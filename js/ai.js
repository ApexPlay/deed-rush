// Computer choices. Sees only a View, so it cannot cheat.

import { CARDS, SETS, SET } from './cards.js';
import { legalActions, shelfInfo, suggestPayment, whoActs } from './rules.js';

const VETOES = CARDS.filter(c => c.key === 'block').length;

const sum = ids => ids.reduce((n, id) => n + CARDS[id].value, 0);
const isFull = (shelves, seat, k) => shelfInfo({ shelves }, seat, k).complete;
const completes = (shelves, seat) => SETS.reduce((n, k) => n + (isFull(shelves, seat, k) ? 1 : 0), 0);
const setOf = (shelves, seat, id) => SETS.find(k => shelves[seat][k].cards.includes(id));

function worth(view, seat) {
  let total = sum(view.purses[seat]);
  for (const k of SETS) {
    const s = view.shelves[seat][k];
    total += sum(s.cards) + sum([s.boost, s.luxury].filter(x => x !== null));
  }
  return total;
}

/** How good a seat's area is. Moves must raise this, so wilds never shuffle back and forth. */
function shape(shelves, seat, wantRent) {
  let score = 0;
  let best = 0;
  for (const k of SETS) {
    const shelf = shelves[seat][k];
    if (!shelf.cards.length) continue;
    const info = shelfInfo({ shelves }, seat, k);
    const real = shelf.cards.some(id => CARDS[id].type !== 'joker');
    if (info.complete) score += 10000 + (info.boost ? 300 : 0) + (info.luxury ? 400 : 0);
    else if (real) score += Math.round(100 * Math.min(1, info.count / info.size) ** 2) + 2 * info.count;
    else score += 1;
    best = Math.max(best, info.fee);
  }
  return score + (wantRent ? best * 30 : 0);
}

/** A copy of the shelves with one seat pair changed. Upgrades of a broken set are dropped. */
function copyRows(shelves, ...seats) {
  const out = shelves.slice();
  for (const seat of seats) {
    const row = {};
    for (const k of SETS) {
      const s = shelves[seat][k];
      row[k] = { cards: s.cards.slice(), boost: s.boost, luxury: s.luxury };
    }
    out[seat] = row;
  }
  return out;
}

function tidy(shelves, seat) {
  for (const k of SETS) if (!isFull(shelves, seat, k)) shelves[seat][k].boost = shelves[seat][k].luxury = null;
}

const remove = (shelves, seat, id) => {
  const k = setOf(shelves, seat, id);
  shelves[seat][k].cards.splice(shelves[seat][k].cards.indexOf(id), 1);
};

/** Shelves after a play that changes deeds, assuming nobody stops it; null for other actions. */
function after(view, shelves, a) {
  const me = view.you;
  if (a.t === 'good' || a.t === 'move' || a.t === 'place') {
    const next = copyRows(shelves, me);
    if (a.t !== 'good') remove(next, me, a.card);
    next[me][a.as].cards.push(a.card);
    tidy(next, me);
    return next;
  }
  if (a.t !== 'trick') return null;
  const key = CARDS[a.card].key;
  if (key !== 'pinch' && key !== 'swap' && key !== 'haul') return null;
  const next = copyRows(shelves, me, a.target);
  if (key === 'haul') {
    const from = next[a.target][a.set];
    if (from.luxury !== null) { from.luxury = null; return next; }
    next[me][a.set].cards.push(...from.cards);
    next[me][a.set].boost ??= from.boost;
    from.cards = [];
  } else {
    remove(next, a.target, a.take);
    if (key === 'swap') {
      remove(next, me, a.give);
      const legal = CARDS[a.give].sets;
      const room = legal.filter(k => next[a.target][k].cards.length < SET[k].size);
      const to = (room.length ? room : legal)
        .reduce((x, k) => (next[a.target][k].cards.length > next[a.target][x].cards.length ? k : x));
      next[a.target][to].cards.push(a.give);
    }
    next[me][a.as].cards.push(a.take);
    tidy(next, me);
  }
  tidy(next, a.target);
  return next;
}

/** Sets a seat is one card short of. */
const nearly = (shelves, seat) => SETS.filter(k => {
  const s = shelves[seat][k];
  return s.cards.length === SET[k].size - 1 && s.cards.length > 0;
});

/** Higher means a better rival to aim at. */
const threat = (view, seat, random) => view.complete[seat] * 1000 + worth(view, seat) * 5 + random() * 4;

/** How much a card in hand is worth keeping. */
function keepValue(view, id) {
  const c = CARDS[id];
  const me = view.you;
  const hand = view.hand;
  if (c.type === 'joker') return 95;
  if (c.sets.length) {
    const near = Math.max(...c.sets.map(k => view.shelves[me][k].cards.length / SET[k].size));
    return 55 + 30 * Math.min(near, 1);
  }
  if (c.type === 'coin') return 10 + c.value * 3;
  const same = hand.filter(x => CARDS[x].key === c.key);
  const extra = same.indexOf(id) > 0 ? 25 : 0;
  const rents = hand.some(x => CARDS[x].key === 'bill' || CARDS[x].key === 'billall');
  const base = {
    block: 92, haul: 90, pinch: 70, swap: 50, bill: 52, billall: 56, debt: 48,
    levy: 40, restock: 46, double: rents ? 44 : 14, boost: 30, luxury: 28,
  }[c.key];
  return base - extra;
}

function chooseDiscard(view) {
  const over = view.hand.length - 7;
  const cards = [...view.hand].sort((a, b) => keepValue(view, a) - keepValue(view, b)).slice(0, over);
  return { t: 'discard', cards };
}

function choosePlace(view, actions, random) {
  let best = actions[0];
  let top = -Infinity;
  for (const a of actions) {
    const s = shape(after(view, view.shelves, a), view.you, false) + random() * 0.5;
    if (s > top) { top = s; best = a; }
  }
  return best;
}

function chooseAnswer(view, level, actions) {
  const me = view.you;
  const p = view.pending;
  const veto = actions.find(a => a.t === 'block');
  const other = actions.find(a => a.t !== 'block');
  if (!veto) return other;
  const count = view.hand.filter(id => CARDS[id].key === 'block').length;
  const unseen = VETOES - count - view.discard.filter(id => CARDS[id].key === 'block').length;
  const short = id => {
    const k = setOf(view.shelves, p.target, id);
    return k !== undefined && view.shelves[p.target][k].cards.length === SET[k].size - 1;
  };
  const afterIt = () => after({ ...view, you: p.by }, view.shelves,
    { t: 'trick', card: p.card, target: p.target, take: p.take, give: p.give, set: p.set,
      as: p.as ?? (p.take === null ? null : CARDS[p.take].sets[0]) });

  if (p.by === me) {
    // Our action was vetoed: is it worth another Veto to push it through?
    let matters = p.key === 'haul' || (p.due !== null && p.due >= 5) || count > 1;
    const next = afterIt();
    if (next && completes(next, me) > completes(view.shelves, me)) matters = true;
    if (level === 'tough' && unseen === 0 && p.due !== null && p.due >= 3) matters = true;
    return matters ? veto : other;
  }

  if (p.due !== null) {
    if (p.due >= 5) return veto;
    const paying = suggestPayment(view);
    const next = copyRows(view.shelves, me);
    for (const id of paying) if (setOf(next, me, id) !== undefined) remove(next, me, id);
    if (completes(next, me) < completes(view.shelves, me)) return veto;
    // would this payment's deeds hand the attacker the game?
    const deeds = paying.filter(id => CARDS[id].sets.length);
    if (view.complete[p.by] === view.goal - 1
      && deeds.some(id => CARDS[id].sets.some(k => view.shelves[p.by][k].cards.length === SET[k].size - 1))) return veto;
    return other;
  }
  if (p.key === 'haul') return view.shelves[me][p.set].luxury !== null ? other : veto;
  const next = afterIt();
  if (next && completes(next, p.by) >= view.goal) return veto;
  if (p.take !== null && short(p.take)) return veto;
  return other;
}

/** Looks for a run of our own plays that reaches the goal; returns its first step. */
function findWin(view, actions, random) {
  const me = view.you;
  let budget = 1500;
  let limit = 2;
  const helps = (shelves, hand, plays, depth) => {
    if (completes(shelves, me) >= view.goal) return true;
    if (depth >= limit || budget <= 0) return false;
    if (plays > 0) for (const id of hand) {
      const tried = new Set();
      for (const k of CARDS[id].sets) {
        if (shelves[me][k].cards.length === 0 && CARDS[id].type === 'joker') continue;
        if (tried.has(k)) continue;
        tried.add(k);
        budget--;
        const next = after(view, shelves, { t: 'good', card: id, as: k });
        if (helps(next, hand.filter(x => x !== id), plays - 1, depth + 1)) return true;
      }
    }
    for (const from of SETS) for (const id of shelves[me][from].cards) {
      if (CARDS[id].type === 'good') continue;
      for (const k of CARDS[id].sets) {
        if (k === from || shelves[me][k].cards.length === 0 || budget <= 0) continue;
        budget--;
        if (helps(after(view, shelves, { t: 'move', card: id, as: k }), hand, plays, depth + 1)) return true;
      }
    }
    return false;
  };

  const firsts = [];
  for (const a of actions) {
    const next = after(view, view.shelves, a);
    if (!next) continue;
    if (completes(next, me) >= view.goal) return a;
    if (a.t === 'good' || a.t === 'move') firsts.push([a, next]);
    else if (completes(next, me) > view.complete[me]) firsts.push([a, next]);
  }
  // Shortest route first, so every step taken gets nearer and wilds cannot go round in circles.
  for (limit = 2; limit <= 3; limit++) {
    budget = 1500;
    for (const [a, next] of firsts.slice(0, 40)) {
      const hand = a.t === 'move' ? view.hand : view.hand.filter(x => x !== a.card);
      const plays = view.plays - (a.t === 'move' ? 0 : 1);
      if (helps(next, hand, plays, 1)) return a;
    }
  }
  return null;
}

function choosePlay(view, level, actions, random) {
  const me = view.you;
  const hand = view.hand;
  const shelves = view.shelves;

  if (level === 'tough') {
    const win = findWin(view, actions, random);
    if (win) return win;
  }

  const hasRent = hand.some(id => CARDS[id].key === 'bill' || CARDS[id].key === 'billall') && view.plays > 0;
  const now = shape(shelves, me, hasRent);
  const nowPlain = shape(shelves, me, false);
  const done = view.complete[me];
  const bank = sum(view.purses[me]);
  const rivals = view.seats.map((_, i) => i).filter(i => i !== me);
  const pay = {};
  const weight = {};
  for (const i of rivals) { pay[i] = worth(view, i); weight[i] = threat(view, i, random); }
  const leader = rivals.reduce((a, b) => (weight[b] > weight[a] ? b : a));
  const vetoes = hand.filter(id => CARDS[id].key === 'block');
  const allVetoesSeen = level === 'tough'
    && vetoes.length + view.discard.filter(id => CARDS[id].key === 'block').length === VETOES;
  const levyOf = i => Math.min(4, SETS.filter(k => shelves[i][k].cards.length).length);

  const money = expected => (expected > 0 ? 6000 + expected * 60 : null);

  function score(a) {
    if (a.t === 'end') return 0;
    const next = after(view, shelves, a);
    if (next && completes(next, me) >= view.goal) return 1e6;

    if (a.t === 'move') {
      const gain = shape(next, me, hasRent) - now;
      if (gain <= 0) return null;
      if (completes(next, me) > done) return 9500;
      return 6900 + Math.min(gain, 90);
    }

    if (a.t === 'good') {
      const gain = shape(next, me, false) - nowPlain;
      if (completes(next, me) > done) return 9000 + Math.min(gain / 100, 200);
      if (completes(next, me) < done) return null;
      const lone = CARDS[a.card].type === 'joker'
        && !shelves[me][a.as].cards.some(id => CARDS[id].type !== 'joker');
      return lone ? 1200 + gain : 5000 + Math.min(gain * 3, 400) + shelves[me][a.as].cards.length * 5;
    }

    const c = CARDS[a.card];
    if (a.t === 'purse') {
      if (c.key === 'block') return vetoes.length > 1 ? 900 : null;
      if (c.key === 'haul') return null;
      const low = bank < 6;
      if (c.type === 'coin') return (low ? 4000 : 1500) + c.value * 10;
      const keep = keepValue(view, a.card);
      if (keep < 30) return (low ? 3600 : 700) - keep;
      if (low && rivals.some(i => pay[i] > 0)) return 3000 - keep * 8;
      return hand.length > 7 ? 600 - keep : null;
    }

    switch (c.key) {
      case 'haul': {
        const to = a.target;
        const strip = shelves[to][a.set].luxury !== null;
        if (strip) return 4500 + (to === leader ? 100 : 0);
        return 8500 + (to === leader ? 200 : 0) + SET[a.set].size + (completes(next, me) > done ? 600 : 0)
          + (allVetoesSeen ? 100 : 0);
      }
      case 'pinch': case 'swap': {
        const mine = shape(next, me, false) - nowPlain;
        const stops = nearly(shelves, a.target).some(k => next[a.target][k].cards.length < shelves[a.target][k].cards.length);
        const handsOver = completes(next, a.target) > view.complete[a.target];
        if (completes(next, me) > done) return 8400 + (handsOver ? -500 : 0) + (c.key === 'pinch' ? 20 : 0);
        if (handsOver || (mine <= 0 && !stops)) return null;
        return 7000 + Math.max(0, Math.min(mine, 300)) + (stops ? 500 : 0) + (a.target === leader ? 60 : 0)
          + (c.key === 'pinch' ? 30 : 0);
      }
      case 'bill': case 'billall': {
        const fee = shelfInfo(view, me, a.set).fee * 2 ** a.double.length;
        const got = c.key === 'bill' ? Math.min(fee, pay[a.target])
          : rivals.reduce((t, i) => t + Math.min(fee, pay[i]), 0);
        const base = money(got - a.double.length * 2.5);
        return base === null ? null : base + (c.key === 'bill' ? weight[a.target] / 1000 : 0);
      }
      case 'debt': {
        const due = view.complete[a.target] > 0 ? 6 : 3;
        const base = money(Math.min(due, pay[a.target]));
        return base === null ? null : base + weight[a.target] / 1000;
      }
      case 'levy':
        return money(rivals.reduce((t, i) => t + Math.min(levyOf(i), pay[i]), 0));
      case 'restock':
        return view.plays >= 2 ? 6500 : hand.length < 7 ? 2500 : null;
      case 'boost': return 2800 + shelfInfo(view, me, a.set).fee * 10;
      case 'luxury': return 2700 + shelfInfo(view, me, a.set).fee * 10;
      default: return null;
    }
  }

  const noise = level === 'tough' ? 0 : 250;
  let best = null;
  let top = -Infinity;
  for (const a of actions) {
    let s = score(a);
    if (s === null) continue;
    if (noise && a.t !== 'end' && s < 1e6) s += random() * noise;
    if (s > top) { top = s; best = a; }
  }
  return best;
}

export function choose(view, level = 'normal', random = Math.random) {
  if (view.you < 0 || whoActs(view) !== view.you) return null;
  if (view.phase === 'draw') return { t: 'draw' };
  if (view.phase === 'discard') return chooseDiscard(view);
  const actions = legalActions(view);
  if (view.phase === 'place') return choosePlace(view, actions, random);
  if (view.phase === 'answer') return chooseAnswer(view, level, actions);
  return choosePlay(view, level, actions, random);
}
