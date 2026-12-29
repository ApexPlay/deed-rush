// Home, setup, friends, lobby, help, settings and end screens, plus the small DOM helpers the table shares.
import { GAME, SETS, SET, PLACES, CARDS } from './cards.js';
import { shelfInfo } from './rules.js';
import { cardFace, setIcon, icon, avatar, boardArt, logo } from './art.js';
import { cleanCode } from './net.js';
import { settings, saveSettings, loadSolo } from './store.js';

/* ---------- helpers ---------- */

// h('button.btn.go', {onclick}, 'text'). Strings become text nodes; only `html` (art) is parsed.
// Money is written ◆ in the game's strings and drawn as a gold coin on screen.
export const withCoins = text => String(text).split('◆').flatMap((part, i) =>
  i ? [Object.assign(document.createElement('i'), { className: 'coin', title: 'coins' }), part] : [part]);
const spoken = text => String(text).replace(/(\d+)◆/g, (_, n) => `${n} ${n === '1' ? 'coin' : 'coins'}`).replaceAll('◆', ' coins');

export function h(spec, props, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className += ' ' + v;
    else if (k.startsWith('on')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : spoken(v));
  }
  el.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false)
    .map(x => {
      if (typeof x !== 'string' || !x.includes('◆')) return x;
      const amount = document.createElement('span');   // one box, so flex gaps don't split it
      amount.append(...withCoins(x));
      return amount;
    }));
  return el;
}
export const art = (svg, cls = 'ico') => h('span.' + cls, { html: svg, 'aria-hidden': 'true' });

export const cardLabel = id => {
  const c = CARDS[id];
  return [c.full, c.value ? `${c.value}◆` : 'no value', c.text].filter(Boolean).join('. ');
};

// A card picture; a real button when it can be tapped.
export function cardEl(id, { compact = false, onclick, cls = '', label } = {}) {
  const el = h(onclick ? 'button.card' : 'span.card', {
    'data-card': id, onclick, 'aria-label': label || cardLabel(id), role: onclick ? null : 'img',
  });
  if (cls) el.className += ' ' + cls;
  if (compact) el.className += ' mini';
  el.innerHTML = cardFace(id, { compact });
  return el;
}

export const total = ids => ids.reduce((sum, id) => sum + CARDS[id].value, 0);

let toastTimer = 0;
export function toast(text) {
  const box = document.getElementById('toast');
  box.replaceChildren(...withCoins(text));
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 3200);
}

const sheets = [];
export const sheetOpen = () => sheets.length > 0;

export function openSheet(title, body, { cls = '', closeText = 'Close', locked = false } = {}) {
  const before = document.activeElement;
  const entry = {};
  const close = () => {
    const i = sheets.indexOf(entry);
    if (i < 0) return;
    sheets.splice(i, 1);
    back.remove();
    if (before && before.isConnected) before.focus();
  };
  const box = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: -1 },
    h('h2', null, title), body,
    locked ? null : h('button.btn.plain.close', { onclick: close }, closeText));
  if (cls) box.className += ' ' + cls;
  const back = h('div.backdrop', { onclick: e => { if (e.target === back && !locked) close(); } }, box);
  back.onkeydown = e => {
    if (e.key === 'Escape' && !locked) { e.stopPropagation(); close(); }
    if (e.key !== 'Tab') return;
    const list = [...box.querySelectorAll('button:not([disabled]),input,select')];
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  entry.close = close;
  sheets.push(entry);
  document.body.append(back);
  box.focus();
  return close;
}
export function closeSheets() { while (sheets.length) sheets[sheets.length - 1].close(); }

/* ---------- screens ---------- */

let root = null;
let nav = null;
let statusLine = null;
let lastStatus = { text: '', canRetry: false };
let lobbyRoom = null;

export function initScreens(el, navigation) { root = el; nav = navigation; }

function screen(cls, ...kids) {
  statusLine = null;
  root.className = 'screen ' + cls;
  root.replaceChildren(...kids.flat().filter(Boolean));
  window.scrollTo(0, 0);
}
const btn = (label, onclick, cls = '') => h('button.btn' + cls, { onclick }, label);

export function showHome() {
  const saved = loadSolo();
  const ver = h('p.ver');
  // package.json holds the one version number; the ApexPlay homepage reads it too.
  fetch(new URL('../package.json', import.meta.url), { cache: 'no-cache' })
    .then(r => r.json()).then(p => { ver.textContent = 'Version ' + p.version; }).catch(() => {});
  screen('home',
    h('h1.sr', null, GAME.title),
    h('div.loop', null,
      art(boardArt(), 'loopart'),
      art(avatar(0), 'token'),
      h('div.loopmid', null,
        art(logo(), 'logo'),
        saved ? btn('Continue', () => nav.resume(), '.go') : btn('Play', showSetup, '.go'))),
    h('div.homerow', null,
      saved ? btn('New game', showSetup, '.full') : null,
      btn('Play with friends online', () => showFriends(), '.full'),
      btn('How to play', showHelp),
      btn('Settings', showSettings)),
    ver);
}

function segmented(label, options, value, onPick) {
  const row = h('div.seg', { role: 'group', 'aria-label': label });
  for (const [v, text] of options) {
    row.append(h('button', {
      'aria-pressed': String(v === value),
      onclick: e => {
        for (const b of row.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
        onPick(v);
      },
    }, text));
  }
  return row;
}

const BOT_NAMES = ['Mika', 'Juno', 'Orrin', 'Sable'];

export function showSetup() {
  const kinds = ['human', 'bot', 'bot', 'bot'];
  const names = [settings.name, '', '', ''];
  const fallback = i => (kinds[i] === 'bot' ? BOT_NAMES[i - 1] : `Player ${i + 1}`);
  const list = h('div.seats');
  const draw = () => {
    list.replaceChildren(...Array.from({ length: settings.players }, (_, i) => h('div.seatrow', null,
      art(avatar(i), 'avatar'),
      h('input', {
        maxlength: 16, value: names[i], placeholder: fallback(i), 'aria-label': `Name for seat ${i + 1}`,
        oninput: e => { names[i] = e.target.value; },
      }),
      i === 0 ? h('span.tag', null, 'You') : segmented(`Seat ${i + 1} is`, [['bot', 'Computer'], ['human', 'Person']], kinds[i],
        v => { kinds[i] = v; draw(); }))));
  };
  draw();
  const start = () => {
    saveSettings({ name: names[0].trim() });
    nav.start(Array.from({ length: settings.players }, (_, i) => ({
      name: names[i].trim() || fallback(i),
      kind: kinds[i],
      level: kinds[i] === 'bot' ? settings.level : null,
    })));
  };
  screen('setup',
    h('h1', null, 'New game'),
    h('h2', null, 'Players'),
    segmented('Players', [[2, '2'], [3, '3'], [4, '4']], settings.players, v => { saveSettings({ players: v }); draw(); }),
    list,
    h('h2', null, 'Computer difficulty'),
    segmented('Difficulty', [['normal', 'Normal'], ['tough', 'Tough']], settings.level, v => saveSettings({ level: v })),
    btn('Start', start, '.go'),
    btn('Back', () => nav.home(), '.plain'));
}

export function showFriends(code = '') {
  const name = h('input', { maxlength: 16, value: settings.name, placeholder: 'Your name', 'aria-label': 'Your name' });
  const codeBox = h('input.code', {
    maxlength: 12, value: code, placeholder: 'ABC234', 'aria-label': 'Room code', autocapitalize: 'characters', autocomplete: 'off',
  });
  const myName = () => {
    saveSettings({ name: name.value.trim() });
    return settings.name || 'Player';
  };
  const join = () => {
    const c = cleanCode(codeBox.value);
    if (!c) { toast('A room code is 6 letters and numbers.'); codeBox.focus(); return; }
    nav.join(c, myName());
  };
  codeBox.onkeydown = e => { if (e.key === 'Enter') join(); };
  lastStatus = { text: '', canRetry: false };
  screen('friends',
    h('h1', null, 'Play with friends'),
    name,
    btn('Create room', () => nav.create(myName()), code ? '' : '.go'),
    h('p', null, 'or join with a code'),
    codeBox,
    btn('Join', join, code ? '.go' : ''),
    btn('Back', () => nav.home(), '.plain'));
}

export function setLobbyStatus(text, canRetry) {
  lastStatus = { text: text || '', canRetry: !!canRetry };
  if (!statusLine) return;
  statusLine.replaceChildren(lastStatus.text);
  if (canRetry) statusLine.append(' ', btn('Try again', () => lobbyRoom.retry(), '.small'));
}

export function showLobby(room) {
  lobbyRoom = room;
  const lobby = room.lobby();
  const seats = lobby?.seats || [];
  const code = lobby?.code || '';
  const copy = async () => {
    const link = `${location.origin}${location.pathname}#room=${code}`;
    try { await navigator.clipboard.writeText(link); toast('Link copied.'); }
    catch { openSheet('Invite link', h('p.wrap', null, link)); }
  };
  const rows = seats.map((s, i) => {
    let text = s.name || '';
    if (s.kind === 'open') text = 'Open';
    if (s.kind === 'closed') text = 'Closed';
    if (s.kind === 'bot') text = `${s.name || 'Computer'} (computer, ${s.level || 'normal'})`;
    const tags = [
      s.kind === 'host' ? 'Host' : null,
      i === lobby.you ? 'You' : null,
      s.kind === 'guest' && s.online === false ? 'reconnecting' : null,
    ].filter(Boolean).join(', ');
    let control = null;
    if (room.host && i > 0 && s.kind !== 'guest') {
      const value = s.kind === 'bot' ? `bot:${s.level || 'normal'}` : s.kind;
      control = h('select', {
        'aria-label': `Seat ${i + 1}`,
        onchange: e => {
          const [kind, level] = e.target.value.split(':');
          room.setSeat(i, { kind, level: level || null });
        },
      }, [['open', 'Open'], ['bot:normal', 'Computer, normal'], ['bot:tough', 'Computer, tough'], ['closed', 'Closed']]
        .map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
    }
    return h('div.seatrow', null, art(avatar(i), 'avatar'),
      h('span.name', null, text, tags ? h('small', null, ` ${tags}`) : null), control);
  });
  const filled = seats.filter(s => ['host', 'guest', 'bot'].includes(s.kind)).length;
  const line = h('p.status', { 'aria-live': 'polite' });
  screen('lobby',
    h('h1', null, 'Room'),
    h('div.bigcode', null, code || 'Connecting…'),
    code ? h('button.btn', { onclick: copy }, art(icon('copy')), ' Copy link') : null,
    h('div.seats', null, rows),
    line,
    room.host
      ? h('button.btn.go', { onclick: () => room.start(), disabled: filled < 2 }, 'Start')
      : h('p', null, 'Waiting for the host to start.'),
    btn('Leave', () => nav.home(), '.plain'));
  statusLine = line;
  setLobbyStatus(lastStatus.text, lastStatus.canRetry);
}

function ruleCard(title, pics, ...lines) {
  return h('section.rule', null, h('h3', null, title),
    pics.length ? h('div.pics', null, pics) : null,
    lines.map(t => h('p', null, t)));
}

function deckTable() {
  const groups = new Map();
  for (const c of CARDS) {
    const key = c.type === 'good' || c.type === 'trick' ? c.key : c.type === 'mixed' ? 'm' + c.sets.join() : c.type + c.value;
    if (!groups.has(key)) groups.set(key, { c, n: 0 });
    groups.get(key).n++;
  }
  return h('div.deck', null, [...groups.values()].map(({ c, n }) => {
    let detail = c.text || '';
    if (c.type === 'good') detail = `${SET[c.key].size} to complete. Rent ${SET[c.key].fees.join(', ')}◆. ${PLACES[c.key].join(', ')}.`;
    if (c.type === 'mixed') detail = c.sets.map(s => SET[s].name).join(' or ');
    return h('div.deckrow', null, cardEl(c.id, { compact: true }),
      h('div', null, h('b', null, `${c.name} × ${n}`), h('small', null, `${c.value}◆. ${detail}`)));
  }));
}

export function showHelp() {
  const pic = test => cardEl(CARDS.find(test).id, { compact: true });
  const type = t => c => c.type === t;
  const trick = k => c => c.key === k;
  const ic = name => art(icon(name), 'bigico');
  openSheet('How to play', h('div.rules', null,
    ruleCard('Goal', [ic('complete')], 'Hold 3 complete sets first. Each city is one set; so are Airports and Utilities.'),
    ruleCard('Your turn', [pic(type('good')), pic(type('coin')), pic(type('trick'))],
      'Draw 2 cards, or 5 if your hand is empty.',
      'Play up to 3 cards: lay a deed, bank a coin or action card, or use an action card.',
      'With more than 7 cards at the end, discard down to 7.'),
    ruleCard('Sets and wild deeds', [pic(type('mixed')), pic(type('joker'))],
      'Split Deeds count as either of two sets, Open Deeds as any. Move them freely during your play step.',
      'Open Deeds alone never complete a set and earn no rent. They have no value.',
      'Extra cards on a full set belong to it.'),
    ruleCard('Upgrades', [ic('boost'), ic('luxury')],
      'One Market Boost, then one Luxury Upgrade, per complete set. They cannot be claimed or swapped, but can pay debts.',
      'If the set stops being complete, its upgrades are discarded. Airports and Utilities cannot be upgraded.'),
    ruleCard('Paying', [pic(trick('bill')), pic(trick('double'))],
      'Pay from your bank and table, never your hand. You choose the cards. No change is given, and you may not add a card you do not need.',
      'If all you have is not enough, it all goes. Two Double Rents make rent 4 times as large.'),
    ruleCard('Veto!', [ic('block'), pic(trick('block'))],
      'When an action is aimed at you, play a Veto! to stop it. It does not use a play. The attacker may answer with their own Veto!, and so on.',
      'A Luxury Upgrade absorbs one Hostile Takeover.'),
    ruleCard('Ending', [],
      'You can win on another player\'s turn. If two qualify together, the player whose turn it is wins.',
      'An empty deck is refilled from the discard pile. If a whole round passes with no card drawn or played, most complete sets wins, then highest value on the table.'),
    ruleCard('Playing online', [ic('wifi')],
      'The host\'s browser holds all hands, so a determined host could look. Fine among friends.',
      'Some school, work and mobile networks block direct connections.'),
    h('h3', null, 'The deck'),
    deckTable()), { cls: 'wide' });
}

export function showSettings() {
  const toggle = (key, label) => h('label.check', null,
    h('input', { type: 'checkbox', checked: settings[key], onchange: e => { saveSettings({ [key]: e.target.checked }); nav.audio(); } }),
    label);
  openSheet('Settings', h('div.settings', null,
    h('label.field', null, 'Your name', h('input', {
      maxlength: 16, value: settings.name, oninput: e => saveSettings({ name: e.target.value.trim() }),
    })),
    toggle('sound', 'Sound'),
    h('label.field', null, 'Volume', h('input', {
      type: 'range', min: 0, max: 1, step: 0.05, value: settings.volume,
      oninput: e => { saveSettings({ volume: Number(e.target.value) }); nav.audio(); },
    })),
    toggle('ambience', 'City murmur'),
    toggle('fast', 'Fast computer players (from the next game)'),
    nav.online() ? null : toggle('debug', 'Debug panel')));
}

export function showEnd(view, { onAgain, onExit, canAgain = true }) {
  const who = view.winner;
  const order = view.seats.map((_, i) => i).sort((a, b) => (b === who) - (a === who) || view.complete[b] - view.complete[a]);
  const rows = order.map(i => h('div.endrow', { class: i === who ? 'won' : '' },
    h('div', null, art(avatar(i), 'avatar'), h('b', null, view.seats[i].name), ` ${view.complete[i]} complete`),
    h('div.endsets', null, SETS.map(key => {
      const info = shelfInfo(view, i, key);
      if (!info.count) return null;
      return h('span.chip', { class: info.complete ? 'done' : '', style: `--set:${SET[key].colour}`, title: SET[key].name,
        'aria-label': `${SET[key].name} ${info.count} of ${info.size}` },
      art(setIcon(key)), `${info.count}/${info.size}`);
    }))));
  const title = who === view.you ? 'You win!' : `${view.seats[who]?.name ?? 'Nobody'} wins`;
  const cheer = view.you < 0 || who === view.you;
  const hero = who === null || who === undefined ? null : h('div.endhero', null,
    cheer ? h('span.confetti', { 'aria-hidden': 'true' }, Array.from({ length: 24 }, (_, i) =>
      h('i', { style: `--i:${i};--d:${(i * 7) % 10};--set:${SET[SETS[i % SETS.length]].colour}` }))) : null,
    art(avatar(who), 'avatar'),
    h('div.wonsets', null, SETS.filter(key => shelfInfo(view, who, key).complete).map((key, i) =>
      h('span.wondeed', { style: `--i:${i};--set:${SET[key].colour}` }, art(setIcon(key)), h('div', null, SET[key].name)))));
  let close = null;
  close = openSheet(title, h('div.end', null, hero, rows,
    canAgain
      ? h('button.btn.go', { onclick: () => { close(); onAgain(); } }, 'Play again')
      : h('p', null, 'The host can start a rematch.'),
    h('button.btn', { onclick: () => { close(); onExit(); } }, 'Home')), { closeText: 'See the table', cls: 'wide' });
  return close;
}
