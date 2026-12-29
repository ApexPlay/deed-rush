// Pure engine. Nothing here mutates its input; chance comes only from state.rng.
// Both piles keep their top card last.

import { CARDS, SETS, SET } from './cards.js';

const DECK_SIZE = CARDS.length;
const HAND_LIMIT = 7;
const PLAYS = 3;
const GOAL = 3;
const BOOST_RENT = 2;
const LUXURY_RENT = 3;

// ---------- chance ----------

function random(s) {
  s.rng = (s.rng + 0x6D2B79F5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ---------- reading a state or a view ----------

const isDeed = id => CARDS[id].sets.length > 0;
const isWild = id => CARDS[id].type === 'mixed' || CARDS[id].type === 'joker';
const complete = (shelf, set) =>
  shelf.cards.length >= SET[set].size && shelf.cards.some(id => CARDS[id].type !== 'joker');
const completeCount = (s, seat) => SETS.reduce((n, k) => n + (complete(s.shelves[seat][k], k) ? 1 : 0), 0);
const setOf = (s, seat, id) => SETS.find(k => s.shelves[seat][k].cards.includes(id)) ?? null;
const sum = ids => ids.reduce((n, id) => n + CARDS[id].value, 0);

function rent(shelf, set) {
  if (!shelf.cards.some(id => CARDS[id].type !== 'joker')) return 0;
  const { size, fees } = SET[set];
  return fees[Math.min(shelf.cards.length, size) - 1]
    + (shelf.boost === null ? 0 : BOOST_RENT) + (shelf.luxury === null ? 0 : LUXURY_RENT);
}

/** Every card a seat can pay with: bank, deeds with a value, upgrades. */
function payable(s, seat) {
  const out = [...s.purses[seat]];
  for (const k of SETS) {
    const shelf = s.shelves[seat][k];
    for (const id of shelf.cards) if (CARDS[id].value > 0) out.push(id);
    if (shelf.boost !== null) out.push(shelf.boost);
    if (shelf.luxury !== null) out.push(shelf.luxury);
  }
  return out;
}

const levyDue = (s, seat) => Math.min(4, SETS.filter(k => s.shelves[seat][k].cards.length > 0).length);
const debtDue = (s, seat) => (completeCount(s, seat) > 0 ? 6 : 3);

export function whoActs(s) {
  switch (s.phase) {
    case 'draw': case 'play': case 'discard': return s.turn;
    case 'answer': return s.pending.actor;
    case 'place': return s.placing[0].seat;
    default: return null;
  }
}

export function shelfInfo(view, seat, set) {
  const shelf = view.shelves[seat][set];
  return {
    count: shelf.cards.length,
    size: SET[set].size,
    complete: complete(shelf, set),
    fee: rent(shelf, set),
    boost: shelf.boost !== null,
    luxury: shelf.luxury !== null,
  };
}

// ---------- legality of an action card ----------

/** Returns an error string, or null when the trick may be used. `s` is a state or a view. */
function trickError(s, hand, seat, a) {
  if (!hand.includes(a.card)) return 'that card is not in your hand';
  const c = CARDS[a.card];
  if (c.type !== 'trick') return 'that is not an action card';
  const key = c.key;
  const doubles = a.double ?? [];
  if (!Array.isArray(doubles) || doubles.length > 2 || new Set(doubles).size !== doubles.length)
    return 'bad Double Rent';
  if (doubles.length) {
    if (key !== 'bill' && key !== 'billall') return 'Double Rent only goes with a rent card';
    if (!doubles.every(id => hand.includes(id) && CARDS[id].key === 'double')) return 'bad Double Rent';
  }
  if (s.plays < 1 + doubles.length) return 'not enough plays left';

  const rival = Number.isInteger(a.target) && a.target >= 0 && a.target < s.seats.length && a.target !== seat;
  const mine = () => (SETS.includes(a.set) ? s.shelves[seat][a.set] : null);
  const looseOf = (who, id) => {
    const k = setOf(s, who, id);
    return k !== null && !complete(s.shelves[who][k], k);
  };
  const badAs = () => a.as != null && !CARDS[a.take].sets.includes(a.as);

  switch (key) {
    case 'pinch':
      if (!rival) return 'choose a rival';
      if (!looseOf(a.target, a.take)) return 'choose a loose deed';
      return badAs() ? 'that deed cannot go there' : null;
    case 'swap':
      if (!rival) return 'choose a rival';
      if (!looseOf(a.target, a.take)) return 'choose a loose deed';
      if (!looseOf(seat, a.give)) return 'choose a loose deed of yours';
      return badAs() ? 'that deed cannot go there' : null;
    case 'haul':
      if (!rival) return 'choose a rival';
      return SETS.includes(a.set) && complete(s.shelves[a.target][a.set], a.set) ? null : 'choose a complete set';
    case 'bill': case 'billall':
      if (key === 'bill' && !rival) return 'choose a rival';
      return mine() && rent(mine(), a.set) > 0 ? null : 'that set earns no rent';
    case 'debt':
      return rival ? null : 'choose a rival';
    case 'levy':
      return s.seats.some((_, i) => i !== seat && levyDue(s, i) > 0) ? null : 'no rival owes anything';
    case 'restock':
      return (s.deck ? s.deck.length : s.deckCount) + s.discard.length > 0 ? null : 'nothing left to draw';
    case 'boost':
      return mine() && !SET[a.set]?.plain && complete(mine(), a.set) && mine().boost === null ? null : 'choose a complete city set without a Boost';
    case 'luxury':
      return mine() && !SET[a.set]?.plain && complete(mine(), a.set) && mine().boost !== null && mine().luxury === null
        ? null : 'choose a set with a Boost';
    case 'block': return 'Veto! only answers an action';
    case 'double': return 'Double Rent only goes with a rent card';
    default: return 'unknown card';
  }
}

// ---------- payment ----------

function paymentCheck(s, seat, cards, due) {
  if (!Array.isArray(cards)) return { ok: false, total: 0, due, error: 'choose cards' };
  const can = payable(s, seat);
  if (new Set(cards).size !== cards.length || !cards.every(id => can.includes(id)))
    return { ok: false, total: 0, due, error: 'you cannot pay with that card' };
  const total = sum(cards);
  if (sum(can) <= due) {
    return cards.length === can.length ? { ok: true, total, due }
      : { ok: false, total, due, error: 'you must pay with everything' };
  }
  if (total < due) return { ok: false, total, due, error: 'not enough' };
  if (cards.some(id => total - CARDS[id].value >= due))
    return { ok: false, total, due, error: 'a card could be left out' };
  return { ok: true, total, due };
}

const owing = view => (view.phase === 'answer' && view.pending && view.pending.due !== null
  && view.pending.target === view.you && view.pending.actor === view.you);

export function checkPayment(view, cards) {
  if (!owing(view)) return { ok: false, total: 0, due: 0, error: 'you owe nothing' };
  return paymentCheck(view, view.you, cards, view.pending.due);
}

/** Least harmful way to cover the debt: bank, then spare deeds, then weak sets, complete sets last. */
export function suggestPayment(view) {
  if (!owing(view)) return [];
  const seat = view.you;
  const due = view.pending.due;
  const can = payable(view, seat);
  if (sum(can) <= due) return can;

  const items = view.purses[seat].map(id => ({ id, value: CARDS[id].value, harm: CARDS[id].value }));
  for (const k of SETS) {
    const shelf = view.shelves[seat][k];
    const full = complete(shelf, k);
    const spare = full && shelf.cards.length > SET[k].size;
    for (const id of shelf.cards) {
      const value = CARDS[id].value;
      if (!value) continue;
      let harm;
      if (spare) harm = 1000 + value * 10;
      else if (full) harm = 40000 + value * 10;
      else harm = 2000 + Math.round(2000 * shelf.cards.length / SET[k].size) + value * 10;
      items.push({ id, value, harm });
    }
    for (const id of [shelf.boost, shelf.luxury])
      if (id !== null) items.push({ id, value: CARDS[id].value, harm: 8000 + CARDS[id].value * 10 });
  }

  // 0/1 knapsack over the amount covered, capped at the debt.
  const best = Array(due + 1).fill(null);
  best[0] = { harm: 0, ids: [] };
  for (const item of items) {
    for (let have = due; have >= 0; have--) {
      const from = best[have];
      if (!from) continue;
      const to = Math.min(due, have + item.value);
      const harm = from.harm + item.harm;
      if (to !== have && (!best[to] || harm < best[to].harm)) best[to] = { harm, ids: [...from.ids, item.id] };
    }
  }
  return best[due].ids;
}

// ---------- copying and views ----------

const copyShelves = shelves => shelves.map(row => {
  const out = {};
  for (const k of SETS) out[k] = { cards: row[k].cards.slice(), boost: row[k].boost, luxury: row[k].luxury };
  return out;
});
const copyPending = p => p && { ...p, queue: p.queue.slice(), double: p.double.slice() };

function common(s) {
  return {
    v: 4,
    seq: s.seq,
    seats: s.seats.map(x => ({ ...x })),
    purses: s.purses.map(x => x.slice()),
    shelves: copyShelves(s.shelves),
    discard: s.discard.slice(),
    turn: s.turn,
    phase: s.phase,
    plays: s.plays,
    goal: s.goal,
    pending: copyPending(s.pending),
    placing: s.placing.map(x => ({ ...x })),
    winner: s.winner,
  };
}

const clone = s => ({ ...common(s), rng: s.rng, hands: s.hands.map(x => x.slice()), deck: s.deck.slice(), idle: s.idle });

export function viewFor(state, seat) {
  const you = Number.isInteger(seat) && seat >= 0 && seat < state.seats.length ? seat : -1;
  return {
    ...common(state),
    you,
    hand: you < 0 ? [] : state.hands[you].slice(),
    handCounts: state.hands.map(h => h.length),
    deckCount: state.deck.length,
    complete: state.seats.map((_, i) => completeCount(state, i)),
    deadline: null,
    auto: state.seats.map(() => false),
  };
}

export function eventsFor(events, seat) {
  return events.map(ev => {
    const out = { ...ev };
    for (const key of ['cards', 'double']) if (Array.isArray(out[key])) out[key] = out[key].slice();
    if (out.e === 'draw' && out.seat !== seat) out.cards = null;
    return out;
  });
}

// ---------- running an action (works on a private copy) ----------

function flagsOf(s) {
  return s.seats.map((_, i) => SETS.map(k => complete(s.shelves[i][k], k)));
}

/** Reports sets completing or breaking, and drops upgrades that lost their footing. */
function sync(g) {
  const { s, ev, flags } = g;
  s.seats.forEach((_, seat) => SETS.forEach((set, n) => {
    const shelf = s.shelves[seat][set];
    const now = complete(shelf, set);
    if (now !== flags[seat][n]) {
      ev.push({ e: now ? 'complete' : 'broken', seat, set });
      flags[seat][n] = now;
    }
    const lost = [];
    if (!now && shelf.boost !== null) { lost.push(shelf.boost); shelf.boost = null; }
    if ((!now || shelf.boost === null) && shelf.luxury !== null) { lost.push(shelf.luxury); shelf.luxury = null; }
    if (lost.length) {
      s.discard.push(...lost);
      ev.push({ e: 'upgradelost', seat, set, cards: lost });
    }
  }));
}

function finish(g, seat, reason) {
  const { s, ev } = g;
  s.phase = 'over';
  s.winner = seat;
  s.pending = null;
  s.placing = [];
  ev.push({ e: 'win', seat, reason });
}

function checkWin(g) {
  const { s } = g;
  const n = s.seats.length;
  for (let k = 0; k < n; k++) {
    const seat = (s.turn + k) % n;
    if (completeCount(s, seat) >= s.goal) { finish(g, seat, 'sets'); return true; }
  }
  return false;
}

function stuck(g) {
  const { s } = g;
  const n = s.seats.length;
  const score = i => [completeCount(s, i), sum(s.purses[i])
    + SETS.reduce((t, k) => {
      const shelf = s.shelves[i][k];
      return t + sum(shelf.cards) + sum([shelf.boost, shelf.luxury].filter(x => x !== null));
    }, 0)];
  let best = (s.turn + 1) % n;
  for (let k = 2; k <= n; k++) {
    const seat = (s.turn + k) % n;
    const [a, b] = score(seat);
    const [c, d] = score(best);
    if (a > c || (a === c && b > d)) best = seat;
  }
  finish(g, best, 'stuck');
}

function drawCards(g, seat, want) {
  const { s, ev } = g;
  const cards = [];
  while (cards.length < want) {
    if (!s.deck.length) {
      if (!s.discard.length) break;
      s.deck = shuffle(s, s.discard);
      s.discard = [];
      ev.push({ e: 'shuffle' });
    }
    cards.push(s.deck.pop());
  }
  s.hands[seat].push(...cards);
  if (cards.length) s.idle = 0;
  ev.push({ e: 'draw', seat, n: cards.length, cards });
}

function nextTurn(g) {
  const { s, ev } = g;
  s.idle++;
  if (s.idle > s.seats.length) { stuck(g); return; }
  s.turn = (s.turn + 1) % s.seats.length;
  s.phase = 'draw';
  s.plays = PLAYS;
  ev.push({ e: 'turn', seat: s.turn });
}

/** Removes a card from a seat's area, returning false if it is not there. */
function lift(s, seat, id) {
  const at = s.purses[seat].indexOf(id);
  if (at >= 0) { s.purses[seat].splice(at, 1); return true; }
  for (const k of SETS) {
    const shelf = s.shelves[seat][k];
    const i = shelf.cards.indexOf(id);
    if (i >= 0) { shelf.cards.splice(i, 1); return true; }
    if (shelf.boost === id) { shelf.boost = null; return true; }
    if (shelf.luxury === id) { shelf.luxury = null; return true; }
  }
  return false;
}

function defaultSet(s, seat, id) {
  const legal = CARDS[id].sets;
  let best = null;
  for (const k of legal) {
    const n = s.shelves[seat][k].cards.length;
    if (n < SET[k].size && (best === null || n > s.shelves[seat][best].cards.length)) best = k;
  }
  return best ?? legal[0];
}

function moveWild(g, seat, id, to) {
  const { s, ev } = g;
  const from = setOf(s, seat, id);
  if (from === to) return;
  s.shelves[seat][from].cards.splice(s.shelves[seat][from].cards.indexOf(id), 1);
  s.shelves[seat][to].cards.push(id);
  ev.push({ e: 'move', seat, card: id, as: to });
}

/** Moves on to the next target of the pending action, or back to the turn. */
function nextTarget(g) {
  const { s } = g;
  const p = s.pending;
  while (p.queue.length) {
    const target = p.queue.shift();
    if (p.key === 'levy') {
      p.due = levyDue(s, target);
      if (!p.due) continue;
    }
    if (p.key === 'debt') p.due = debtDue(s, target);
    p.target = p.actor = target;
    p.blocks = 0;
    s.phase = 'answer';
    return;
  }
  s.pending = null;
  s.phase = 'play';
}

/** A target is dealt with: place any received wilds, check for a win, carry on. */
function settled(g) {
  const { s } = g;
  sync(g);
  if (s.placing.length) { s.phase = 'place'; return; }
  if (!checkWin(g)) nextTarget(g);
}

function resolve(g) {
  const { s, ev } = g;
  const p = s.pending;
  const { by, target } = p;
  if (p.key === 'pinch') {
    const as = p.as ?? defaultSet(s, by, p.take);
    lift(s, target, p.take);
    s.shelves[by][as].cards.push(p.take);
    ev.push({ e: 'take', from: target, to: by, card: p.take, as });
  } else if (p.key === 'swap') {
    lift(s, target, p.take);
    lift(s, by, p.give);
    const mine = p.as ?? defaultSet(s, by, p.take);
    s.shelves[by][mine].cards.push(p.take);
    const theirs = defaultSet(s, target, p.give);
    s.shelves[target][theirs].cards.push(p.give);
    ev.push({ e: 'swap', a: by, b: target, cardA: p.give, cardB: p.take });
    if (isWild(p.give)) s.placing.push({ seat: target, card: p.give });
  } else if (p.key === 'haul') {
    const from = s.shelves[target][p.set];
    const to = s.shelves[by][p.set];
    if (from.luxury !== null) {
      s.discard.push(from.luxury);
      ev.push({ e: 'upgradelost', seat: target, set: p.set, cards: [from.luxury] });
      from.luxury = null;
    } else {
      to.cards.push(...from.cards);
      from.cards = [];
      const spare = [];
      if (from.boost !== null) {
        if (to.boost === null) to.boost = from.boost;
        else spare.push(from.boost);
        from.boost = null;
      }
      ev.push({ e: 'haul', from: target, to: by, set: p.set });
      if (spare.length) {
        s.discard.push(...spare);
        ev.push({ e: 'upgradelost', seat: by, set: p.set, cards: spare });
      }
    }
  }
  settled(g);
}

function pay(g, cards) {
  const { s, ev } = g;
  const { by, target, due } = s.pending;
  ev.push({ e: 'pay', from: target, to: by, cards: cards.slice(), due });
  const deeds = [];
  for (const id of cards) {
    lift(s, target, id);
    if (isDeed(id)) deeds.push(id);
    else s.purses[by].push(id);
  }
  // plain deeds first, so wild ones default next to them
  deeds.sort((a, b) => Number(isWild(a)) - Number(isWild(b)));
  for (const id of deeds) {
    s.shelves[by][defaultSet(s, by, id)].cards.push(id);
    if (isWild(id)) s.placing.push({ seat: by, card: id });
  }
  settled(g);
}

function useTrick(g, seat, a) {
  const { s, ev } = g;
  const hand = s.hands[seat];
  const error = trickError(s, hand, seat, a);
  if (error) return error;
  const id = a.card;
  const key = CARDS[id].key;
  const double = (a.double ?? []).slice();
  for (const used of [id, ...double]) hand.splice(hand.indexOf(used), 1);
  s.plays -= 1 + double.length;
  s.idle = 0;

  const aimed = ['pinch', 'swap', 'haul', 'bill', 'debt'].includes(key);
  const onSet = ['haul', 'bill', 'billall', 'boost', 'luxury'].includes(key);
  ev.push({ e: 'trick', seat, card: id, key, target: aimed ? a.target : null, set: onSet ? a.set : null, double });

  if (key === 'boost' || key === 'luxury') {
    s.shelves[seat][a.set][key] = id;
    ev.push({ e: 'upgrade', seat, set: a.set, card: id });
    checkWin(g);
    return null;
  }
  if (key === 'restock') {
    drawCards(g, seat, 3);   // drawn before it is discarded, so it cannot draw itself
    s.discard.push(id);
    return null;
  }
  s.discard.push(id, ...double);

  let queue;
  if (aimed) queue = [a.target];
  else queue = s.seats.slice(1).map((_, i) => (seat + i + 1) % s.seats.length);
  let due = null;
  if (key === 'bill' || key === 'billall') due = rent(s.shelves[seat][a.set], a.set) * 2 ** double.length;
  s.pending = {
    key, card: id, by: seat, target: queue[0], actor: queue[0], blocks: 0, due, queue,
    take: key === 'pinch' || key === 'swap' ? a.take : null,
    give: key === 'swap' ? a.give : null,
    set: onSet ? a.set : null,
    as: key === 'pinch' || key === 'swap' ? a.as ?? null : null,
    double,
  };
  nextTarget(g);
  return null;
}

function run(g, seat, a) {
  const { s, ev } = g;
  const hand = s.hands[seat];
  switch (s.phase) {
    case 'draw':
      if (a.t !== 'draw') return 'draw first';
      drawCards(g, seat, hand.length ? 2 : 5);
      s.phase = 'play';
      s.plays = PLAYS;
      return null;

    case 'play':
      if (a.t === 'end') {
        if (hand.length > HAND_LIMIT) s.phase = 'discard';
        else nextTurn(g);
        return null;
      }
      if (a.t === 'move') {
        const from = setOf(s, seat, a.card);
        if (from === null || !isWild(a.card)) return 'only your wild deeds can move';
        if (from === a.as || !CARDS[a.card].sets.includes(a.as)) return 'that deed cannot go there';
        moveWild(g, seat, a.card, a.as);
        sync(g);
        checkWin(g);
        return null;
      }
      if (a.t !== 'good' && a.t !== 'purse' && a.t !== 'trick') return 'that cannot be done now';
      if (s.plays < 1) return 'no plays left';
      if (a.t === 'trick') {
        const error = useTrick(g, seat, a);
        if (!error && (s.phase === 'play')) sync(g);
        return error;
      }
      if (!hand.includes(a.card)) return 'that card is not in your hand';
      if (a.t === 'good') {
        if (!isDeed(a.card)) return 'that is not a deed';
        const as = a.as ?? (CARDS[a.card].type === 'good' ? CARDS[a.card].key : null);
        if (!CARDS[a.card].sets.includes(as)) return 'that deed cannot go there';
        hand.splice(hand.indexOf(a.card), 1);
        s.shelves[seat][as].cards.push(a.card);
        ev.push({ e: 'good', seat, card: a.card, as });
      } else {
        const c = CARDS[a.card];
        if (c.type !== 'coin' && c.type !== 'trick') return 'that card cannot be banked';
        hand.splice(hand.indexOf(a.card), 1);
        s.purses[seat].push(a.card);
        ev.push({ e: 'purse', seat, card: a.card });
      }
      s.plays--;
      s.idle = 0;
      sync(g);
      checkWin(g);
      return null;

    case 'answer': {
      const p = s.pending;
      if (a.t === 'block') {
        if (!hand.includes(a.card) || CARDS[a.card].key !== 'block') return 'you have no such Veto!';
        hand.splice(hand.indexOf(a.card), 1);
        s.discard.push(a.card);
        p.blocks++;
        p.actor = p.blocks % 2 ? p.by : p.target;
        ev.push({ e: 'block', seat, card: a.card });
        return null;
      }
      if (a.t === 'accept') {
        if (p.blocks % 2) {
          ev.push({ e: 'stopped', target: p.target });
          settled(g);
        } else if (p.due !== null) {
          if (sum(payable(s, seat)) > 0) return 'you must pay';
          pay(g, []);
        } else resolve(g);
        return null;
      }
      if (a.t === 'pay') {
        if (p.blocks % 2 || p.due === null) return 'you owe nothing';
        const check = paymentCheck(s, seat, a.cards, p.due);
        if (!check.ok) return check.error;
        pay(g, a.cards);
        return null;
      }
      return 'answer first';
    }

    case 'place': {
      if (a.t !== 'place') return 'place your deed first';
      if (a.card !== s.placing[0].card) return 'place the other deed first';
      if (!CARDS[a.card].sets.includes(a.as)) return 'that deed cannot go there';
      moveWild(g, seat, a.card, a.as);
      s.placing.shift();
      settled(g);
      return null;
    }

    case 'discard': {
      if (a.t !== 'discard') return 'discard first';
      const cards = a.cards;
      if (!Array.isArray(cards) || cards.length !== hand.length - HAND_LIMIT
        || new Set(cards).size !== cards.length || !cards.every(id => hand.includes(id)))
        return `discard down to exactly ${HAND_LIMIT}`;
      for (const id of cards) hand.splice(hand.indexOf(id), 1);
      s.discard.push(...cards);
      ev.push({ e: 'discard', seat, cards: cards.slice() });
      nextTurn(g);
      return null;
    }

    default:
      return 'the game is over';
  }
}

export function apply(state, seat, action) {
  if (!action || typeof action !== 'object') return { ok: false, error: 'bad action' };
  if (state.phase === 'over') return { ok: false, error: 'the game is over' };
  if (seat !== whoActs(state)) return { ok: false, error: 'not your decision' };
  const s = clone(state);
  const g = { s, ev: [], flags: flagsOf(s) };
  const error = run(g, seat, action);
  if (error) return { ok: false, error };
  s.seq++;
  return { ok: true, state: s, events: g.ev };
}

export function newGame({ seats, seed }) {
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > 5) throw new Error('2 to 5 seats');
  const n = seats.length;
  const s = {
    v: 4, seq: 0, rng: seed >>> 0,
    seats: seats.map(x => ({
      name: String(x.name ?? ''),
      kind: x.kind === 'bot' ? 'bot' : 'human',
      level: x.kind === 'bot' ? (x.level === 'tough' ? 'tough' : 'normal') : null,
    })),
    hands: seats.map(() => []),
    purses: seats.map(() => []),
    shelves: seats.map(() => Object.fromEntries(SETS.map(k => [k, { cards: [], boost: null, luxury: null }]))),
    deck: CARDS.map(c => c.id), discard: [], turn: 0, phase: 'draw', plays: PLAYS, goal: GOAL, idle: 0,
    pending: null, placing: [], winner: null,
  };
  shuffle(s, s.deck);
  for (let round = 0; round < 5; round++) for (let i = 0; i < n; i++) s.hands[i].push(s.deck.pop());
  s.turn = Math.floor(random(s) * n);
  const check = audit(s);
  if (!check.ok) throw new Error('the deck is wrong');
  return { state: s, events: [{ e: 'start', first: s.turn }, { e: 'turn', seat: s.turn }] };
}

export function audit(state) {
  const count = Array(DECK_SIZE).fill(0);
  let total = 0;
  let stray = false;
  const see = ids => {
    for (const id of ids) {
      total++;
      if (Number.isInteger(id) && id >= 0 && id < DECK_SIZE) count[id]++;
      else stray = true;
    }
  };
  see(state.deck);
  see(state.discard);
  state.hands.forEach(see);
  state.purses.forEach(see);
  for (const row of state.shelves) for (const k of SETS) {
    see(row[k].cards);
    see([row[k].boost, row[k].luxury].filter(x => x !== null));
  }
  const missing = [];
  const repeated = [];
  count.forEach((n, id) => { if (!n) missing.push(id); else if (n > 1) repeated.push(id); });
  const ok = !stray && total === DECK_SIZE && CARDS.length === DECK_SIZE && !missing.length && !repeated.length;
  return { ok, total, missing, repeated };
}

export function debugGive(state, seat, card) {
  if (state.phase === 'over') return { ok: false, error: 'the game is over' };
  if (!Number.isInteger(seat) || !state.hands[seat]) return { ok: false, error: 'no such seat' };
  const s = clone(state);
  const pile = s.deck.includes(card) ? s.deck : s.discard.includes(card) ? s.discard : null;
  if (!pile) return { ok: false, error: 'that card is not in the deck or discard pile' };
  pile.splice(pile.indexOf(card), 1);
  s.hands[seat].push(card);
  s.seq++;
  return { ok: true, state: s, events: [{ e: 'draw', seat, n: 1, cards: [card] }] };
}

// ---------- listing choices ----------

export function legalActions(view) {
  const me = view.you;
  if (me < 0 || view.phase === 'over' || whoActs(view) !== me) return [];
  const hand = view.hand;

  if (view.phase === 'draw') return [{ t: 'draw' }];

  if (view.phase === 'discard') {
    const cards = [...hand].sort((a, b) => CARDS[a].value - CARDS[b].value).slice(0, hand.length - HAND_LIMIT);
    return [{ t: 'discard', cards }];
  }

  if (view.phase === 'place') {
    const id = view.placing[0].card;
    return CARDS[id].sets.map(as => ({ t: 'place', card: id, as }));
  }

  if (view.phase === 'answer') {
    const out = hand.filter(id => CARDS[id].key === 'block').map(card => ({ t: 'block', card }));
    if (owing(view) && sum(payable(view, me)) > 0) out.push({ t: 'pay', cards: suggestPayment(view) });
    else out.push({ t: 'accept' });
    return out;
  }

  const out = [];
  if (view.plays > 0) {
    const rivals = view.seats.map((_, i) => i).filter(i => i !== me);
    const loose = who => SETS.flatMap(k => (complete(view.shelves[who][k], k) ? [] : view.shelves[who][k].cards));
    const doubles = hand.filter(id => CARDS[id].key === 'double');
    const offer = a => { if (!trickError(view, hand, me, a)) out.push(a); };
    for (const card of hand) {
      const c = CARDS[card];
      if (c.sets.length) {
        for (const as of c.sets) out.push({ t: 'good', card, as });
        continue;
      }
      out.push({ t: 'purse', card });
      if (c.type !== 'trick') continue;
      switch (c.key) {
        case 'pinch': case 'swap': {
          const mine = c.key === 'swap' ? loose(me) : [null];
          for (const target of rivals) for (const take of loose(target)) for (const give of mine) {
            for (const as of isWild(take) ? CARDS[take].sets : [CARDS[take].key])
              offer(give === null ? { t: 'trick', card, target, take, as } : { t: 'trick', card, target, take, give, as });
          }
          break;
        }
        case 'haul':
          for (const target of rivals) for (const set of SETS) offer({ t: 'trick', card, target, set });
          break;
        case 'bill': case 'billall':
          for (const set of SETS) for (let n = 0; n <= doubles.length && n <= 2; n++) {
            const base = { t: 'trick', card, set, double: doubles.slice(0, n) };
            if (c.key === 'billall') offer(base);
            else for (const target of rivals) offer({ ...base, target });
          }
          break;
        case 'debt':
          for (const target of rivals) offer({ t: 'trick', card, target });
          break;
        case 'boost': case 'luxury':
          for (const set of SETS) offer({ t: 'trick', card, set });
          break;
        default:
          offer({ t: 'trick', card });
      }
    }
  }
  for (const k of SETS) for (const card of view.shelves[me][k].cards)
    if (isWild(card)) for (const as of CARDS[card].sets) if (as !== k) out.push({ t: 'move', card, as });
  out.push({ t: 'end' });
  return out;
}
