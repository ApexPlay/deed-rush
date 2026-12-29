// The table: rivals, your sets, hand, sheets and target picking.
import { SETS, SET, CARDS } from './cards.js';
import { legalActions, suggestPayment, checkPayment, shelfInfo, whoActs } from './rules.js';
import { setIcon, icon, avatar, cardBack } from './art.js';
import { play, setAudio } from './audio.js';
import { settings, saveSettings } from './store.js';
import { playEvents, describe } from './motion.js';
import { withCoins, h, art, cardEl, total, toast, openSheet, closeSheets, sheetOpen, showHelp, showSettings, showEnd } from './screens.js';

// Order in which the choices of each action card are asked.
const ORDER = {
  pinch: ['target', 'take', 'as'], swap: ['target', 'take', 'give', 'as'], haul: ['target', 'set'],
  bill: ['set', 'target', 'double'], billall: ['set', 'double'], debt: ['target'],
  boost: ['set'], luxury: ['set'], levy: [], restock: [],
};
const fieldValue = (a, f) => (f === 'double' ? (a.double || []).length : a[f]);
const shelfCards = shelf => [...shelf.cards, shelf.boost, shelf.luxury].filter(x => x !== null && x !== undefined);

export function mountBoard(root, session, { onExit, onAgain, room = null }) {
  let view = session.view();
  let legal = [];
  let pick = null;        // {card, actions, picks}
  let chosen = null;      // Set of card ids for payment or discard
  let busy = false;       // an action is on its way
  let alive = true;
  let running = false;
  let ended = false;
  let autoTimer = 0;
  let deadlineAt = null;
  let lastTick = 0;
  let closeCardSheet = null;
  let dockKey = '';
  const queue = [];
  const log = [];

  const bar = h('header.bar', { 'data-a': 'turn' });
  const rivals = h('section.rivals', { 'aria-label': 'Rivals' });
  const middle = h('section.middle');
  const mine = h('section.mine', { 'aria-label': 'Your area' });
  const prompt = h('p.prompt', { 'aria-live': 'polite' });
  const panel = h('div.panel');
  const hand = h('div.hand', { 'data-a': 'hand', 'aria-label': 'Your hand' });
  const dock = h('section.dock', null, prompt, panel, hand);
  const logLine = h('button.logline', { onclick: () => logList() });
  const debugBox = h('section.debug');
  const arena = h('div.arena', null, rivals, middle, mine);
  const table = h('div.table', null, bar, logLine, arena, dock, debugBox);
  const cover = h('div.cover', { hidden: true });
  root.className = 'board';
  root.replaceChildren(table, cover);

  const name = s => view.seats[s]?.name ?? '';
  const me = () => (view.you >= 0 ? view.you : view.turn);
  const myDecision = () => view.you >= 0 && view.phase !== 'over' && whoActs(view) === view.you;

  // Which corner of the table a seat sits in. You are bottom-left and play runs clockwise.
  const CORNERS = { 2: ['bl', 'tr'], 3: ['bl', 'tl', 'tr'], 4: ['bl', 'tl', 'tr', 'br'], 5: ['bl', 'tl', 'tr', 'br', 'br2'] };
  const corner = s => { const n = view.seats.length; return CORNERS[n][(s - me() + n) % n]; };

  function send(action) {
    if (busy) return;
    busy = true;
    pick = null;
    clearTimeout(autoTimer);
    closeSheets();
    play('tap');
    session.act(action);
    setTimeout(() => { busy = false; }, 3000); // in case a dropped link never answers
  }

  /* ---------- bar, rivals, middle ---------- */

  function seatNote(s) {
    if (room && room.lobby()?.seats[s]?.kind === 'guest' && room.lobby().seats[s].online === false) return 'reconnecting';
    return view.auto?.[s] ? 'computer playing' : '';
  }

  function renderBar() {
    bar.classList.toggle('you', view.turn === view.you && view.phase !== 'over');
    const turn = view.turn === view.you ? 'Your turn' : `${name(view.turn)}'s turn`;
    bar.replaceChildren(
      h('button.iconbtn', { 'aria-label': 'Menu', onclick: menu }, art(icon('menu'))),
      view.phase === 'over' ? '' : art(avatar(view.turn), 'avatar'),
      h('b.turn', null, view.phase === 'over' ? 'Game over' : turn),
      h('span.clock'),
      h('span.plays', { role: 'img', 'aria-label': `Plays left ${view.plays} of 3` }, 'Plays ', [1, 2, 3].map(n => h('i', { class: n <= view.plays ? 'on' : '' }))),
      h('button.iconbtn.ask', { 'aria-label': 'Quick rules', title: 'Quick rules', onclick: quickRules }, '?'),
      h('button.iconbtn', {
        'aria-label': settings.sound ? 'Turn sound off' : 'Turn sound on',
        'aria-pressed': String(!settings.sound),
        onclick: () => {
          saveSettings({ sound: !settings.sound });
          setAudio({ sound: settings.sound, volume: settings.volume, ambience: settings.ambience });
          renderBar();
        },
      }, art(icon(settings.sound ? 'sound' : 'mute'))));
    tick();
  }

  function tick() {
    const clock = bar.querySelector('.clock');
    if (!clock) return;
    if (deadlineAt === null || view.phase === 'over') { clock.textContent = ''; return; }
    const left = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
    clock.textContent = `${left}s`;
    clock.classList.toggle('low', left <= 5);
    if (left > 0 && left <= 5 && left !== lastTick && myDecision()) play('tick');
    lastTick = left;
  }

  const cards = n => `${n} card${n === 1 ? '' : 's'}`;

  // Would this card turn an unfinished set of yours into a complete one?
  function completes(set, add, remove) {
    if (!set || view.you < 0 || shelfInfo(view, view.you, set).complete) return false;
    const after = [...view.shelves[view.you][set].cards.filter(id => id !== remove && id !== add), add];
    return after.length >= SET[set].size && after.some(id => CARDS[id].type !== 'joker');
  }
  const done = yes => (yes ? h('span.badge', null, 'Completes set!') : null);

  function miniSets(s) {
    return SETS.map(key => {
      const ids = shelfCards(view.shelves[s][key]);
      return ids.length ? h('span.stack', { style: `--set:${SET[key].colour}` }, ids.map(id => {
        const c = CARDS[id], el = cardEl(id, { compact: true });
        el.title = `${c.full}, ${c.value ? c.value + ' coins' : 'no value'}`;
        el.dataset.value = c.value || '–';
        return el;
      })) : null;
    });
  }

  function options(field) {
    if (!pick || nextField() !== field) return [];
    return [...new Set(candidates().map(a => fieldValue(a, field)))];
  }

  function renderRivals() {
    const targets = options('target');
    const n = view.seats.length;
    const list = view.seats.slice(1).map((_, i) => (me() + i + 1) % n);
    rivals.replaceChildren(...list.map(s => {
      const note = seatNote(s);
      const glow = targets.includes(s);
      return h('button.rival', {
        'data-a': `seat-${s}`,
        class: [`at-${corner(s)}`, n === 5 && corner(s).startsWith('br') ? 'crowd' : '', view.turn === s ? 'active' : '', glow ? 'pick' : '', targets.length && !glow ? 'dim' : ''].join(' '),
        'aria-label': `${name(s)}: ${view.handCounts[s]} cards in hand, bank ${total(view.purses[s])} from ${cards(view.purses[s].length)}, ${view.complete[s]} complete sets. ${note}`,
        onclick: () => (glow ? choose('target', s) : detail(s)),
      },
      h('span.who', null, art(avatar(s), 'avatar'), h('b', null, name(s)), note ? h('small.note', null, note) : null, view.turn === s && view.phase !== 'over' ? h('span.now', null, 'Turn') : null),
      h('span.stats', null,
        h('span', null, `Hand ${view.handCounts[s]}`),
        h('span.money', { 'data-a': `bank-${s}`, title: `${cards(view.purses[s].length)} in bank` }, `${total(view.purses[s])}◆`),
        h('span', null, `Sets ${view.complete[s]}/3`)),
      h('span.pips', null, SETS.map(key => {
        const info = shelfInfo(view, s, key);
        return h('span.pip', {
          'data-a': `set-${s}-${key}`, style: `--set:${SET[key].colour}`, title: `${SET[key].name} ${info.count}/${info.size}`,
          class: (info.count ? '' : 'empty') + (info.complete ? ' done' : ''),
        }, art(setIcon(key)), h('i', null, info.count || '·'));
      })),
      h('span.minis', null, miniSets(s)));
    }));
  }

  // The bar already names whose turn it is, so on yours the middle says what is left to do.
  function centreText() {
    if (view.phase === 'over') return 'Game over';
    if (view.turn !== view.you) return `${name(view.turn)}'s turn`;
    if (view.phase === 'draw') return 'Draw first';
    return `${view.plays} play${view.plays === 1 ? '' : 's'} left`;
  }

  function awaiting() {
    const w = whoActs(view);
    const whom = w === view.you ? 'you' : name(w);
    if (view.phase !== 'draw') return `Waiting for ${whom} to play`;
    return `Waiting for ${whom} to draw ${(w === view.you ? view.hand.length : view.handCounts[w]) ? 2 : 5} cards`;
  }

  function renderMiddle() {
    const drawable = legal.some(a => a.t === 'draw');
    const top = view.discard[view.discard.length - 1];
    middle.replaceChildren(
      h('button.pile', {
        'data-a': 'deck', class: drawable ? 'glow' : '', 'aria-label': `Deck, ${view.deckCount} cards${drawable ? '. Draw' : ''}`,
        onclick: () => { if (drawable) send({ t: 'draw' }); },
      }, h('span.card', { html: cardBack() }), h('b', null, view.deckCount)),
      h('div.centre', { 'aria-hidden': 'true' }, art(avatar(view.turn), 'avatar'),
        h('span', null, centreText())),
      h('button.pile', {
        'data-a': 'discard', 'aria-label': `Discard pile, ${view.discard.length} cards`, onclick: discardList,
      }, top === undefined ? h('span.card.none') : cardEl(top, { compact: true }), h('b', null, view.discard.length)));
    middle.dataset.turn = view.phase === 'over' ? '' : corner(view.turn);
    let last = log[log.length - 1] || 'The log starts here.';
    // A new turn says nothing the bar doesn't, so say what the table is waiting for.
    if (/ (turn|starts?)\.$/.test(last) && view.phase !== 'over') last = awaiting();
    logLine.replaceChildren(...withCoins(last));
    logLine.setAttribute('aria-label', `Latest: ${last.replaceAll('◆', ' coins')} Open the full log`);
  }

  /* ---------- your area ---------- */

  function renderMine() {
    const s = me();
    const sets = options('set');
    const moves = legal.filter(a => a.t === 'move');
    mine.replaceChildren(
      h('div.plate', { 'data-a': `seat-${s}` },
        h('span.who', null, art(avatar(s), 'avatar'), h('b', null, view.you < 0 ? `${name(s)}'s table` : 'You')),
        h('p.goal', null, h('span', null, 'Sets '), h('b', null, `${view.complete[s]}/3`)),
        h('button.bank', { 'data-a': `bank-${s}`, onclick: () => bankSheet(s) },
          h('b', null, `Bank ${total(view.purses[s])}◆`), h('span', null, ` ${cards(view.purses[s].length)}`))),
      h('div.sets', null, SETS.map(key => {
        const info = shelfInfo(view, s, key);
        const shelf = view.shelves[s][key];
        const glow = sets.includes(key);
        const onlyOpen = shelf.cards.length > 0 && shelf.cards.every(id => CARDS[id].type === 'joker');
        const wild = !pick && moves.some(m => shelf.cards.includes(m.card));
        return h('div.set', {
          'data-a': `set-${s}-${key}`, style: `--set:${SET[key].colour}`,
          class: [info.complete ? 'done' : '', info.count ? '' : 'empty', glow ? 'pick' : '', sets.length && !glow ? 'dim' : ''].join(' '),
        },
        h('button.setmain', {
          'aria-label': `${SET[key].name}: ${info.count} of ${info.size}${info.complete ? ', complete' : ''}, rent ${info.fee}`,
          onclick: () => (glow ? choose('set', key) : setSheet(s, key)),
        },
        art(setIcon(key), 'seticon'),
        h('span.setname', null, h('span.long', null, SET[key].name), h('span.short', null, SET[key].short)),
        info.complete ? h('span.count.ok', null, art(icon('complete')), `${info.count}/${info.size}`) : h('span.count', null, `${info.count}/${info.size}`),
        onlyOpen ? h('span.needs', null, 'Needs a deed') : h('span.rent', null, h('span.word', null, 'Rent '), `${info.fee}◆`),
        info.boost || info.luxury ? h('span.ups', null,
          info.boost ? art(icon('boost')) : null, info.luxury ? art(icon('luxury')) : null) : null,
        h('span.minis', null, shelfCards(shelf).map(id => cardEl(id, { compact: true })))),
        wild ? h('button.flip', { onclick: () => flipSheet(key) }, art(icon('flip')), h('span.sr', null, 'Flip wild')) : null);
      })));
  }

  /* ---------- sheets ---------- */

  // The edge cases people stop to argue about, short enough to read mid-turn.
  function quickRules() {
    const part = (title, lines) => [h('h3', null, title), h('ul', null, lines.map(t => h('li', null, t)))];
    openSheet('Quick rules', h('div.rules.quick', null,
      part('Your turn', ['Draw 2 (5 if your hand is empty), then play up to 3 cards.', 'Discard down to 7 at the end.']),
      part('Paying', [
        'Pay from your bank and table, never your hand. You pick the cards, in any order.',
        'No change. You cannot add a card you do not need.',
        'Short? Everything with a value goes. Money lands in their bank, deeds on their table.',
        'The suggested payment spends bank first and full sets last.',
      ]),
      part('Wild deeds', [
        'Split Deed: either of its two colours. Open Deed: any set.',
        'Moving a wild on your turn is free.',
        'An Open Deed has no value: it cannot be banked or used to pay, and alone it completes nothing.',
      ]),
      part('Stealing and blocking', [
        'Single deeds can only be taken or swapped from unfinished sets.',
        'Hostile Takeover takes a whole complete set. A Luxury Upgrade absorbs one.',
        'Veto! costs no play and can itself be Vetoed.',
      ]),
      part('Rent', ['Each Double Rent costs one more play; two make rent 4 times as large.']),
      h('button.btn', { onclick: showHelp }, 'Full rules')), {});
  }

  function menu() {
    const close = openSheet('Menu', h('div.choices', null,
      h('button.btn', { onclick: () => { close(); showHelp(); } }, 'How to play'),
      h('button.btn', { onclick: () => { close(); showSettings(); } }, 'Settings'),
      h('button.btn', { onclick: () => { close(); logList(); } }, 'Log'),
      view.phase === 'over' ? h('button.btn', { onclick: () => { close(); ended = false; finish(); } }, 'Results') : null,
      h('button.btn', { onclick: () => { close(); onExit(); } }, 'Leave game')));
  }

  const logList = () => openSheet('Log', h('ol.fulllog', null, [...log].reverse().map(t => h('li', null, t))));
  const discardList = () => openSheet('Discard pile',
    view.discard.length
      ? h('div.cards', null, [...view.discard].reverse().map(id => cardEl(id, { compact: true })))
      : h('p', null, 'Nothing here yet.'));

  function setBlock(s, key) {
    const ids = shelfCards(view.shelves[s][key]);
    const info = shelfInfo(view, s, key);
    return h('div.block', { style: `--set:${SET[key].colour}` },
      h('h3', null, art(setIcon(key)), `${SET[key].name} ${info.count}/${info.size}`, info.complete ? ' · Complete' : ''),
      h('p', null, `Rent now ${info.fee}◆. By cards: ${SET[key].fees.join(', ')}◆.`),
      h('p.streets', null, view.shelves[s][key].cards.map(id => CARDS[id].street || CARDS[id].name).join(', ')),
      h('div.cards', null, ids.map(id => cardEl(id))));
  }
  const setSheet = (s, key) => openSheet(SET[key].name, setBlock(s, key));
  const bankSheet = s => openSheet(`${name(s)}: bank ${total(view.purses[s])}◆, ${cards(view.purses[s].length)}`,
    view.purses[s].length ? h('div.cards', null, view.purses[s].map(id => cardEl(id))) : h('p', null, 'The bank is empty.'));
  function detail(s) {
    const keys = SETS.filter(key => view.shelves[s][key].cards.length);
    openSheet(name(s), h('div', null,
      h('p', null, `${view.handCounts[s]} cards in hand. ${view.complete[s]} complete sets.`),
      keys.map(key => setBlock(s, key)),
      h('h3', null, `Bank ${total(view.purses[s])}◆, ${cards(view.purses[s].length)}`),
      h('div.cards', null, view.purses[s].map(id => cardEl(id, { compact: true })))), { cls: 'wide' });
  }

  function flipSheet(key) {
    const ids = view.shelves[view.you][key].cards;
    openSheet('Flip wild', h('div', null, ids.map(id => {
      const to = legal.filter(a => a.t === 'move' && a.card === id);
      if (!to.length) return null;
      return h('div.flipline', null, cardEl(id, { compact: true }),
        h('div.choices', null, to.map(a => h('button.btn', { onclick: () => send(a) }, `Move to ${SET[a.as].name}`, done(completes(a.as, id))))));
    })), { closeText: 'Cancel' });
  }

  function cardSheet(id) {
    if (pick) return;
    const c = CARDS[id];
    const acts = legal.filter(a => a.card === id && (a.t === 'good' || a.t === 'purse'));
    const tricks = legal.filter(a => a.card === id && a.t === 'trick');
    const buttons = acts.map(a => h('button.btn', { class: a.t === 'good' ? 'go' : '', onclick: () => send(a) },
      a.t === 'good' ? `Add to ${SET[a.as].name}` : `Bank as ${c.value}◆`, done(a.t === 'good' && completes(a.as, id))));
    if (tricks.length) {
      buttons.unshift(h('button.btn.go', {
        onclick: () => {
          closeSheets();
          pick = { card: id, actions: tricks, picks: {} };
          settle();
          render();
          panel.querySelector('button')?.focus();
        },
      }, 'Use'));
    }
    let why = '';
    if (!buttons.length) {
      if (myDecision() && view.phase === 'draw') why = 'Draw your cards first.';
      else if (!myDecision() || view.phase !== 'play') why = 'You cannot play cards right now.';
      else if (!view.plays) why = 'No plays left this turn.';
      else why = 'This card has no use right now.';
    } else if (c.type === 'trick' && !tricks.length) {
      why = c.key === 'double' ? 'Double Rent is added when you use a rent card.'
        : c.key === 'block' ? 'Veto! is offered when an action is aimed at you.'
        : c.key === 'boost' || c.key === 'luxury' ? 'You need a complete city set first.' : 'It has no legal target now.';
    }
    closeCardSheet = openSheet(c.full, h('div.cardsheet', null,
      cardEl(id, { cls: 'large' }),
      h('p', null, c.text || (c.sets.length ? c.sets.map(k => SET[k].name).join(' or ') : `${c.value}◆`)),
      why ? h('p.why', null, why) : null,
      h('div.choices', null, buttons)), { closeText: 'Cancel' });
  }

  /* ---------- picking targets ---------- */

  const candidates = () => pick.actions.filter(a => Object.entries(pick.picks).every(([f, v]) => fieldValue(a, f) === v));
  const nextField = () => ORDER[CARDS[pick.card].key].find(f => !(f in pick.picks));

  // Fill in every choice that has only one answer.
  function settle() {
    for (let f = nextField(); f; f = nextField()) {
      const values = [...new Set(candidates().map(a => fieldValue(a, f)))];
      if (values.length !== 1) break;
      pick.picks[f] = values[0];
    }
  }
  function choose(field, value) {
    if (!pick || nextField() !== field) return;
    pick.picks[field] = value;
    settle();
    play('tap');
    render();
    panel.querySelector('button')?.focus();
  }

  function outcome(a) {
    const c = CARDS[a.card];
    const rivalsList = view.seats.map((_, s) => s).filter(s => s !== view.you);
    const fee = () => shelfInfo(view, view.you, a.set).fee * 2 ** (a.double?.length || 0);
    switch (c.key) {
      case 'pinch': return `Claim ${CARDS[a.take].full} from ${name(a.target)}${a.as ? ` into ${SET[a.as].name}` : ''}`;
      case 'swap': return `Give ${CARDS[a.give].full}, get ${CARDS[a.take].full} from ${name(a.target)}${a.as ? ` into ${SET[a.as].name}` : ''}`;
      case 'haul': return `Take over ${name(a.target)}'s ${SET[a.set].name}`;
      case 'bill': return `${name(a.target)} pays ${fee()}◆`;
      case 'billall': return `Every rival pays ${fee()}◆`;
      case 'debt': return `${name(a.target)} pays ${view.complete[a.target] ? 6 : 3}◆`;
      case 'levy': return rivalsList.map(s => `${name(s)} pays ${Math.min(4, SETS.filter(k => view.shelves[s][k].cards.length).length)}◆`).join(', ');
      case 'restock': return 'Draw 3 cards';
      default: return `Add ${c.name} to ${SET[a.set].name}`;
    }
  }

  const ASK = {
    target: 'Tap a rival.', take: 'Tap the deed you want.', give: 'Tap the deed you give.',
    as: 'Which set does it join?', set: 'Tap a set.', double: 'Add Double Rent?',
  };

  function pickPanel() {
    const f = nextField();
    const cancel = h('button.btn.plain', { onclick: () => { pick = null; render(); } }, 'Cancel');
    const cardName = CARDS[pick.card].name;
    if (!f) {
      const action = candidates()[0];
      return [`${outcome(action)}.`, [h('div.row', null, h('button.btn.go.primary', { onclick: () => send(action) }, 'Confirm',
        done(action.take !== undefined && completes(action.as ?? CARDS[action.take].sets[0], action.take, action.give))), cancel)]];
    }
    const values = [...new Set(candidates().map(a => fieldValue(a, f)))];
    const option = v => {
      const on = () => choose(f, v);
      if (f === 'take' || f === 'give') return cardEl(v, { onclick: on, cls: 'pickable' });
      if (f === 'target') return h('button.btn', { onclick: on }, name(v));
      if (f === 'double') {
        const set = pick.picks.set;
        const fee = shelfInfo(view, view.you, set).fee * 2 ** v;
        return h('button.btn', { onclick: on }, v ? `${v} Double Rent (${v + 1} plays): ${fee}◆` : `No Double Rent: ${fee}◆`);
      }
      const seat = f === 'set' && pick.picks.target !== undefined ? pick.picks.target : view.you;
      const fee = f === 'set' && seat === view.you ? ` · ${shelfInfo(view, seat, v).fee}◆` : '';
      return h('button.btn.setbtn', { onclick: on, style: `--set:${SET[v].colour}` }, art(setIcon(v)), `${SET[v].name}${fee}`,
        done(f === 'as' && completes(v, pick.picks.take, pick.picks.give)));
    };
    return [`${cardName}: ${ASK[f]}`, [h('div.options', null, values.map(option)), h('div.row', null, cancel)]];
  }

  /* ---------- answer, place, discard ---------- */

  function story() {
    const p = view.pending;
    const c = CARDS[p.card].name;
    const mineSide = view.you === p.by;
    if (p.blocks % 2 === 1) return `${name(p.target)} played Veto! against your ${c}.`;
    const lead = p.blocks ? `${name(p.by)} vetoed your Veto! ` : '';
    const by = mineSide ? 'You' : name(p.by);
    const what = {
      pinch: () => `wants to claim your ${CARDS[p.take].full}.`,
      swap: () => `wants to trade their ${CARDS[p.give].full} for your ${CARDS[p.take].full}.`,
      haul: () => `wants to take over your ${SET[p.set].name}.`,
      bill: () => `charges you ${p.due}◆ rent for ${SET[p.set].name}.`,
      billall: () => `charges everyone rent for ${SET[p.set].name}. You owe ${p.due}◆.`,
      debt: () => `claims a debt of ${p.due}◆ from you.`,
      levy: () => `calls a Windfall. You owe ${p.due}◆.`,
    }[p.key];
    const doubled = p.double?.length ? ` (rent x${2 ** p.double.length})` : '';
    return `${lead}${by} played ${c}: ${what ? what() : ''}${doubled}`;
  }

  function payPicker() {
    const s = view.you;
    const table = SETS.flatMap(k => shelfCards(view.shelves[s][k]));
    const payable = [...view.purses[s], ...table].filter(id => CARDS[id].value > 0);
    if (!chosen) chosen = new Set(suggestPayment(view));
    const check = checkPayment(view, [...chosen]);
    const all = total(payable) <= check.due;
    const item = id => cardEl(id, {
      compact: true, cls: 'pickable' + (chosen.has(id) ? ' chosen' : ''), label: `${CARDS[id].full}, ${CARDS[id].value}◆${chosen.has(id) ? ', selected' : ''}`,
      onclick: () => {
        if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
        play('tap');
        renderDock();
        panel.querySelector(`[data-card="${id}"]`)?.focus();
      },
    });
    const group = (title, ids) => (ids.length ? h('div.paygroup', null, h('h3', null, title), h('div.cards', null, ids.map(item))) : null);
    return [
      group('Bank', view.purses[s].filter(id => CARDS[id].value > 0)),
      group('Table', table.filter(id => CARDS[id].value > 0)),
      h('p.sum', null, `Selected ${check.total}◆ / Owed ${check.due}◆`,
        check.total > check.due ? ' · No change is given' : '',
        !check.ok && check.total >= check.due && check.error ? ` · ${check.error}` : ''),
      h('button.btn.go.primary', { disabled: !check.ok, onclick: () => send({ t: 'pay', cards: [...chosen] }) }, all ? 'Pay all' : 'Pay now'),
    ];
  }

  function answerPanel() {
    const block = legal.find(a => a.t === 'block');
    const accept = legal.find(a => a.t === 'accept');
    const pays = legal.some(a => a.t === 'pay');
    const p = view.pending;
    const kids = [h('div.story', null, cardEl(p.card, { compact: true }),
      p.blocks ? h('span.tag', null, `${p.blocks} Veto! so far`) : null)];
    if (block) {
      kids.push(h('button.btn.veto', { onclick: () => send(block) }, art(icon('block')), 'Play Veto!'));
    }
    if (pays) kids.push(...payPicker());
    else if (accept) {
      const broke = p.due && view.you === p.target && p.blocks % 2 === 0;
      kids.push(h('button.btn.go.primary', { onclick: () => send(accept) }, broke ? 'Accept (nothing to pay with)' : 'Accept'));
    }
    return [story(), kids];
  }

  function placePanel() {
    const id = view.placing[0].card;
    return [`Where does ${CARDS[id].full} go?`, [h('div.story', null, cardEl(id, { compact: true })),
      h('div.options', null, legal.filter(a => a.t === 'place').map(a =>
        h('button.btn.setbtn', { onclick: () => send(a), style: `--set:${SET[a.as].colour}` }, art(setIcon(a.as)), SET[a.as].name, done(completes(a.as, id)))))]];
  }

  function discardPanel() {
    const need = view.hand.length - 7;
    if (!chosen) chosen = new Set();
    return [`Discard ${need} card${need === 1 ? '' : 's'}: tap them in your hand.`, [
      h('button.btn.go.primary', { disabled: chosen.size !== need, onclick: () => send({ t: 'discard', cards: [...chosen] }) },
        `Discard ${chosen.size} / ${need}`)]];
  }

  function waiting() {
    const w = whoActs(view);
    if (view.phase === 'over') return `${name(view.winner)} wins.`;
    if (view.phase === 'answer') return `Waiting for ${name(w)} to answer…`;
    if (view.phase === 'place') return `${name(w)} is placing a deed…`;
    return `${name(w)} is playing…`;
  }

  function renderDock() {
    let text = '';
    let kids = [];
    let showHand = true;
    let mode = 'idle';
    if (!myDecision()) {
      text = waiting();
      if (view.phase === 'over') kids = [h('div.row', null, h('button.btn.go', { onclick: () => { ended = false; finish(); } }, 'Results'), h('button.btn', { onclick: onExit }, 'Home'))];
    } else if (view.phase === 'answer') {
      [text, kids] = answerPanel(); showHand = false; mode = 'answer';
    } else if (view.phase === 'place') {
      [text, kids] = placePanel(); showHand = false; mode = 'place';
    } else if (view.phase === 'discard') {
      [text, kids] = discardPanel(); mode = 'discard';
    } else if (view.phase === 'draw') {
      text = 'Draw your cards.';
      kids = [h('button.btn.go.primary', { onclick: () => send({ t: 'draw' }) }, view.hand.length ? 'Draw 2' : 'Draw 5')];
    } else if (pick) {
      [text, kids] = pickPanel(); showHand = false; mode = 'pick';
    } else {
      text = view.plays ? 'Tap a card to play it.' : 'No plays left. End your turn.';
      const end = legal.find(a => a.t === 'end');
      if (end) kids = [h('button.btn.go.end', { class: view.plays ? '' : 'glow', onclick: () => send(end) }, 'End turn')];
    }
    dock.classList.toggle('rise', mode === 'answer' || mode === 'place');
    panel.replaceChildren(...kids.filter(Boolean));
    hand.hidden = !showHand || view.you < 0;
    const n = view.hand.length;
    prompt.replaceChildren(text, hand.hidden ? '' : h('span.handn', { class: n > 7 ? 'over' : '' }, `Your hand ${n}/7`));
    // Faded while the cards can't be played: not your turn, or not drawn yet.
    hand.classList.toggle('wait', view.phase !== 'over' && (!myDecision() || view.phase === 'draw'));
    const scroll = hand.scrollLeft;
    const need = mode === 'discard';
    hand.style.setProperty('--n', view.hand.length);
    hand.replaceChildren(...view.hand.map(id => cardEl(id, {
      cls: need && chosen.has(id) ? 'chosen' : '',
      onclick: () => {
        if (!need) { cardSheet(id); return; }
        if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
        renderDock();
        hand.querySelector(`[data-card="${id}"]`)?.focus();
      },
    })));
    hand.scrollLeft = scroll;
    const key = `${mode}:${view.seq}`;
    if (key !== dockKey && (mode === 'answer' || mode === 'place')) {
      dock.scrollIntoView({ block: 'nearest' });
      panel.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    }
    dockKey = key;
  }

  /* ---------- debug ---------- */

  function renderDebug() {
    const dbg = session.debug;
    debugBox.hidden = !dbg;
    if (!dbg) return;
    const info = dbg.info();
    const open = debugBox.querySelector('details')?.open;
    const cardSel = h('select', { 'aria-label': 'Card to give' }, CARDS.map(c => h('option', { value: c.id }, `${c.id} ${c.full}`)));
    const seatSel = h('select', { 'aria-label': 'Seat' }, view.seats.map((s, i) => h('option', { value: i }, s.name)));
    const audit = info.audit;
    debugBox.replaceChildren(h('details', { open },
      h('summary', null, 'Debug'),
      h('p', null, `Deck ${info.deck.length}, discard ${info.discard.length}, hands ${info.handCounts.join(' / ')}`),
      h('p', null, `Audit ${audit.ok ? 'ok' : 'FAILED'} (${audit.total}); missing ${audit.missing.join(',') || 'none'}; repeated ${audit.repeated.join(',') || 'none'}`),
      h('p', null, `Seed ${info.seed}, phase ${info.phase}, seq ${info.seq}`),
      h('p', null, `Next: ${info.deck.slice(0, 5).map(id => `${id} ${CARDS[id].full}`).join(', ')}`),
      h('div.row', null, cardSel, seatSel, h('button.btn.small', {
        onclick: () => {
          const res = dbg.give(Number(seatSel.value), Number(cardSel.value));
          if (res && res.ok === false) toast(res.error);
          view = session.view();
          render();
        },
      }, 'Give card'))));
  }

  /* ---------- drawing and updates ---------- */

  function renderCover() {
    const s = session.handover;
    const on = s !== null && s !== undefined;
    table.inert = on;
    if (!on) { cover.hidden = true; cover.replaceChildren(); return false; }
    closeSheets();
    pick = null;
    chosen = null;
    hand.replaceChildren();
    panel.replaceChildren();
    const v = session.view();
    const p = v.pending;
    let why = 'It is your turn.';
    if (v.phase === 'answer' && p) why = p.actor === p.target ? `${v.seats[p.by].name} played ${CARDS[p.card].name}.` : `${v.seats[p.target].name} played Veto!`;
    else if (v.phase === 'place') why = 'You received a wild deed.';
    else if (v.phase === 'discard') why = 'Discard to finish your turn.';
    const button = h('button.btn.go', { onclick: () => session.ready() }, `I'm ${v.seats[s].name}`);
    cover.replaceChildren(art(avatar(s), 'avatar big'), h('h2', null, `Pass to ${v.seats[s].name}`), h('p', null, why), button);
    cover.hidden = false;
    button.focus();
    return true;
  }

  function render() {
    if (!alive || renderCover()) return;
    legal = view.you >= 0 ? legalActions(view) : [];
    renderBar();
    renderRivals();
    renderMiddle();
    renderMine();
    renderDock();
    renderDebug();
  }

  // A seat with no Veto! must not give itself away, so a forced accept goes through by itself.
  function autoAccept() {
    clearTimeout(autoTimer);
    if (session.handover !== null && session.handover !== undefined) return;
    if (!myDecision() || view.phase !== 'answer') return;
    if (legal.length !== 1 || legal[0].t !== 'accept') return;
    const seq = view.seq;
    autoTimer = setTimeout(() => { if (alive && view.seq === seq) send({ t: 'accept' }); }, 900 + Math.random() * 1100);
  }

  function finish() {
    if (ended || view.phase !== 'over') return;
    ended = true;
    closeSheets();
    showEnd(view, { onAgain, onExit, canAgain: !room || room.host });
  }

  function apply(next) {
    if (next.seq !== view.seq || next.you !== view.you) {
      pick = null;
      chosen = null;
      if (closeCardSheet) closeCardSheet();
      closeCardSheet = null;
    }
    if (ended && next.phase !== 'over') { // rematch on the same table
      ended = false;
      log.length = 0;
      closeSheets();
    }
    view = next;
    render();
  }

  // "You" only when one person reads this screen: online, or a single human at this device.
  const reader = v => (!room && v.seats.filter(s => s.kind === 'human').length > 1 ? -1 : v.you);

  async function pump() {
    if (running) return;
    running = true;
    while (alive && queue.length) {
      if (queue.length > 3) queue.splice(0, queue.length - 1);
      const item = queue.shift();
      if (cover.hidden) await playEvents(root, item.events, item.view, reader(item.view));
      if (!alive) break;
      apply(item.view);
      if (!queue.length) busy = false; // buttons stay locked until the new ones are drawn
    }
    running = false;
    if (alive) { autoAccept(); finish(); }
  }

  const off = session.on(msg => {
    if (!alive) return;
    if (msg.type === 'refused') {
      busy = false;
      toast(msg.error || 'That is not allowed.');
      play('error');
      if (msg.view) apply(msg.view);
      return;
    }
    clearTimeout(autoTimer);
    for (const ev of msg.events) {
      const line = describe(ev, msg.view, reader(msg.view));
      if (line) log.push(line);
    }
    deadlineAt = msg.view.deadline === null || msg.view.deadline === undefined ? null : Date.now() + msg.view.deadline;
    renderCover();   // hide the last player's hand before anything animates
    queue.push(msg);
    pump();
  });

  function keys(e) {
    if (sheetOpen() || e.ctrlKey || e.metaKey || e.altKey || !cover.hidden) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (/^[1-9]$/.test(e.key)) {
      const id = view.hand[Number(e.key) - 1];
      if (id !== undefined && !hand.hidden) hand.querySelector(`[data-card="${id}"]`)?.click();
    } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      panel.querySelector('.primary:not([disabled])')?.click();
    } else if (e.key === 'e' || e.key === 'E') {
      panel.querySelector('.end')?.click();
    } else if (e.key === 'Escape' && pick) {
      pick = null;
      render();
    }
  }
  document.addEventListener('keydown', keys);
  const timer = setInterval(tick, 500);

  if (view.deadline !== null && view.deadline !== undefined) deadlineAt = Date.now() + view.deadline;
  window.scrollTo(0, 0);
  render();
  autoAccept();
  finish();

  return function unmount() {
    alive = false;
    off();
    clearTimeout(autoTimer);
    clearInterval(timer);
    document.removeEventListener('keydown', keys);
    closeSheets();
    for (const g of document.querySelectorAll('.ghost, .moment')) g.remove();
    root.className = '';
    root.replaceChildren();
  };
}
