// Event animation, log text and sound calls.
import { SET, CARDS } from './cards.js';
import { cardFace, cardBack, icon, setIcon } from './art.js';
import { play } from './audio.js';

const who = (view, seat) => view.seats[seat]?.name ?? 'Someone';
const cardName = id => CARDS[id]?.full ?? 'a card';
const district = key => SET[key]?.name ?? '';
const list = ids => ids.map(cardName).join('; '); // deed names hold a comma

// `me` is the one person reading this log, who is "You" in it; leave it out when the screen is shared.
export function describe(ev, view, me = -1) {
  const n = s => (s === me ? 'You' : who(view, s));
  const o = s => (s === me ? 'you' : who(view, s));
  const own = s => (s === me ? 'Your' : `${who(view, s)}'s`);
  const v = (s, one, you) => `${n(s)} ${s === me ? you : one}`;
  switch (ev.e) {
    case 'start': return `${v(ev.first, 'starts', 'start')}.`;
    case 'turn': return `${own(ev.seat)} turn.`;
    case 'draw': return `${v(ev.seat, 'draws', 'draw')} ${ev.n} card${ev.n === 1 ? '' : 's'}.`;
    case 'good': return CARDS[ev.card]?.type === 'good'
      ? `${v(ev.seat, 'lays', 'lay')} ${cardName(ev.card)}.`
      : `${v(ev.seat, 'lays', 'lay')} ${cardName(ev.card)} in ${district(ev.as)}.`;
    case 'purse': return `${v(ev.seat, 'banks', 'bank')} ${CARDS[ev.card].value}◆.`;
    case 'move': return `${v(ev.seat, 'moves', 'move')} ${cardName(ev.card)} to ${district(ev.as)}.`;
    case 'trick': {
      let text = `${v(ev.seat, 'plays', 'play')} ${cardName(ev.card)}`;
      if (ev.set) text += ` for ${district(ev.set)}`;
      if (ev.target !== null && ev.target !== undefined) text += ` on ${o(ev.target)}`;
      if (ev.double?.length) text += `, rent x${2 ** ev.double.length}`;
      return text + '.';
    }
    case 'block': return `${v(ev.seat, 'plays', 'play')} Veto!`;
    case 'stopped': return `The action on ${o(ev.target)} is stopped.`;
    case 'pay': return ev.cards.length
      ? `${v(ev.from, 'pays', 'pay')} ${o(ev.to)} ${ev.cards.reduce((s, id) => s + CARDS[id].value, 0)}◆ (${list(ev.cards)}).`
      : `${v(ev.from, 'has', 'have')} nothing to pay ${o(ev.to)}.`;
    case 'take': return `${v(ev.to, 'claims', 'claim')} ${cardName(ev.card)} from ${o(ev.from)}.`;
    case 'swap': return `${n(ev.a)} and ${o(ev.b)} trade ${cardName(ev.cardA)} and ${cardName(ev.cardB)}.`;
    case 'haul': return `${v(ev.to, 'takes', 'take')} over ${district(ev.set)} from ${o(ev.from)}.`;
    case 'upgrade': return `${v(ev.seat, 'adds', 'add')} ${cardName(ev.card)} to ${district(ev.set)}.`;
    case 'upgradelost': return `${v(ev.seat, 'loses', 'lose')} ${list(ev.cards)} on ${district(ev.set)}.`;
    case 'complete': return `${v(ev.seat, 'completes', 'complete')} ${district(ev.set)}!`;
    case 'broken': return `${own(ev.seat)} ${district(ev.set)} is broken.`;
    case 'discard': return `${v(ev.seat, 'discards', 'discard')} ${ev.cards.length}.`;
    case 'shuffle': return 'The discard pile is shuffled into a new deck.';
    case 'win': return `${v(ev.seat, 'wins', 'win')}${ev.reason === 'stuck' ? ' as the game stalls' : ''}!`;
    default: return null;
  }
}

const wait = ms => new Promise(done => setTimeout(done, ms));
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const anchor = (root, ...names) => {
  for (const name of names) {
    const el = root.querySelector(`[data-a="${name}"]`);
    if (el && el.getClientRects().length) return el;
  }
  return null;
};
const seatSpot = (root, s) => anchor(root, `seat-${s}`);
const setSpot = (root, s, key) => anchor(root, `set-${s}-${key}`, `seat-${s}`);
const bankSpot = (root, s) => anchor(root, `bank-${s}`, `seat-${s}`);
const cardSpot = (root, id) => root.querySelector(`[data-card="${id}"]`);

// A copy of the card travels from one element to another.
function fly(from, to, svg, ms = 260) {
  if (!from || !to) return wait(0);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const w = 56, hgt = w * 1.4;
  const at = r => `translate(${r.left + r.width / 2 - w / 2}px, ${r.top + r.height / 2 - hgt / 2}px)`;
  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = svg;
  document.body.append(ghost);
  const frames = calm()
    ? [{ transform: at(b), opacity: 0 }, { transform: at(b), opacity: 1 }]
    : [{ transform: at(a) }, { transform: `translate(${((a.left + a.width / 2) + (b.left + b.width / 2)) / 2 - w / 2}px, ${((a.top + a.height / 2) + (b.top + b.height / 2)) / 2 - hgt / 2 - 28}px) rotate(5deg) scale(1.12)` }, { transform: at(b) }];
  ghost.animate(frames, { duration: ms, easing: 'ease-out', fill: 'forwards' });
  return wait(ms).then(() => ghost.remove());
}

async function glow(el, cls, ms) {
  if (!el) return;
  el.classList.add(cls);
  await wait(ms);
  el.classList.remove(cls);
}

// A short, hard jolt for the thing that was just hit.
function shake(el, px = 7) {
  if (!el || calm()) return;
  el.animate([0, -px, px, -px * .7, px * .5, -px * .25, 0].map(x => ({ translate: `${x}px 0`, rotate: `${x / 4}deg` })), { duration: 420 });
}

// The big moments: one flash and a stamped banner over the table. The log line already says it aloud.
function moment(kind, art, title, line, colour, ms) {
  const el = document.createElement('div');
  el.className = `moment ${kind}`;
  el.setAttribute('aria-hidden', 'true');
  if (colour) el.style.setProperty('--set', colour);
  el.innerHTML = `<div class="stampbox">${art}<b></b><span></span></div>`;
  el.querySelector('b').textContent = title;
  el.querySelector('span').textContent = line.replaceAll('◆', ' coins');
  document.body.append(el);
  shake(el.firstChild, 10);
  return wait(ms).then(() => el.remove());
}

const TRICK_SOUND = {
  pinch: 'pinch', swap: 'swap', haul: 'haul', block: 'block', bill: 'bill', billall: 'bill', double: 'bill',
  levy: 'debt', debt: 'debt', restock: 'draw', boost: 'upgrade', luxury: 'upgrade',
};

function animate(root, ev, view, me) {
  const face = id => cardFace(id, { compact: true });
  const n = s => (s === me ? 'You' : who(view, s));
  const o = s => (s === me ? 'you' : who(view, s));
  const s = (seat, one, you) => `${n(seat)} ${seat === me ? you : one}`;
  switch (ev.e) {
    case 'turn':
      if (ev.seat === view.you) play('turn');
      glow(anchor(root, 'turn'), 'pulse', 420); // not awaited: the game does not wait for it
      return wait(0);
    case 'draw': {
      play('draw');
      const to = ev.seat === view.you ? anchor(root, 'hand', `seat-${ev.seat}`) : seatSpot(root, ev.seat);
      return fly(anchor(root, 'deck'), to, cardBack());
    }
    case 'good':
      play('place');
      return fly(cardSpot(root, ev.card) || seatSpot(root, ev.seat), setSpot(root, ev.seat, ev.as), face(ev.card));
    case 'move':
      play('place');
      return fly(cardSpot(root, ev.card) || seatSpot(root, ev.seat), setSpot(root, ev.seat, ev.as), face(ev.card));
    case 'purse':
      play('coin');
      return fly(cardSpot(root, ev.card) || seatSpot(root, ev.seat), bankSpot(root, ev.seat), face(ev.card));
    case 'trick':
      play(TRICK_SOUND[ev.key] || 'tap');
      {
        const flight = fly(cardSpot(root, ev.card) || seatSpot(root, ev.seat), anchor(root, 'discard'), face(ev.card), 420);
        if (ev.key !== 'haul') return flight;
        shake(setSpot(root, ev.target, ev.set));
        return Promise.all([flight, moment('threat', face(ev.card), 'Hostile Takeover!',
          `${s(ev.seat, 'goes', 'go')} after ${ev.target === me ? 'your' : `${who(view, ev.target)}'s`} ${district(ev.set)}`, SET[ev.set]?.colour, 1000)]);
      }
    case 'block':
      play('block');
      shake(root.querySelector('.centre'), 10);
      return Promise.all([
        fly(cardSpot(root, ev.card) || seatSpot(root, ev.seat), anchor(root, 'discard'), face(ev.card), 420),
        moment('veto', icon('block'), 'Veto!', s(ev.seat, 'slams it down', 'slam it down'), null, 850),
      ]);
    case 'pay':
      if (ev.cards.length) play('coin');
      return Promise.all(ev.cards.map(id => fly(seatSpot(root, ev.from), seatSpot(root, ev.to), face(id), 320)));
    case 'take':
      play('pinch');
      return fly(cardSpot(root, ev.card) || seatSpot(root, ev.from), setSpot(root, ev.to, ev.as), face(ev.card), 360);
    case 'swap':
      play('swap');
      return Promise.all([
        fly(seatSpot(root, ev.a), seatSpot(root, ev.b), face(ev.cardA), 420),
        fly(seatSpot(root, ev.b), seatSpot(root, ev.a), face(ev.cardB), 420),
      ]);
    case 'haul':
      play('seize');
      shake(setSpot(root, ev.from, ev.set), 9);
      return Promise.all([
        glow(setSpot(root, ev.from, ev.set), 'sweep', 700),
        glow(setSpot(root, ev.to, ev.set), 'sweep', 700),
        moment('seize', setIcon(ev.set), 'Set seized!', `${s(ev.to, 'takes', 'take')} ${district(ev.set)} from ${o(ev.from)}`, SET[ev.set].colour, 1150),
      ]);
    case 'upgrade': play('upgrade'); return glow(setSpot(root, ev.seat, ev.set), 'flare', 400);
    case 'complete':
      play('complete');
      shake(setSpot(root, ev.seat, ev.set), 5);
      return Promise.all([
        glow(setSpot(root, ev.seat, ev.set), 'flare', 500),
        moment('won', icon('complete'), 'Set complete!', `${s(ev.seat, 'completes', 'complete')} ${district(ev.set)}`, SET[ev.set].colour, 950),
      ]);
    case 'broken':
      play('broken');
      shake(setSpot(root, ev.seat, ev.set));
      return glow(setSpot(root, ev.seat, ev.set), 'sweep', 400);
    case 'win': play(view.you === -1 || ev.seat === view.you ? 'win' : 'lose'); return wait(300);
    default: return wait(0);
  }
}

export async function playEvents(root, events, view, me = -1) {
  if (document.hidden) return;
  for (const ev of events) {
    // A set that arrives by takeover has just had its banner.
    const said = ev.e === 'complete' && events.some(e => e.e === 'haul' && e.to === ev.seat && e.set === ev.set);
    try { await animate(root, said ? { e: 'none' } : ev, view, me); }
    catch (err) { console.error(err); }
  }
}
