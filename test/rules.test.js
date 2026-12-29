import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, SETS, SET, GAME, card } from '../js/cards.js';
import {
  newGame, apply, viewFor, eventsFor, legalActions, suggestPayment, checkPayment, shelfInfo, whoActs, audit, debugGive,
} from '../js/rules.js';

const ids = key => CARDS.filter(c => c.key === key).map(c => c.id);
const coins = v => CARDS.filter(c => c.type === 'coin' && c.value === v).map(c => c.id);
const split = (a, b) => CARDS.filter(c => c.type === 'mixed' && c.sets[0] === a && c.sets[1] === b).map(c => c.id);
const [MAPS, TEA, GEMS, CLOCKS, SPICE, BOOKS] = ['maps', 'tea', 'gems', 'clocks', 'spice', 'books'].map(ids);
const [PINCH, SWAP, HAUL, VETO, BILL, ALL, DOUBLE, LEVY, DEBT, RESTOCK, BOOST, LUX] =
  ['pinch', 'swap', 'haul', 'block', 'bill', 'billall', 'double', 'levy', 'debt', 'restock', 'boost', 'luxury'].map(ids);
const OPEN = ids('joker');

/** A table with exactly the cards asked for; everything else stays in the deck. Seat 0 is playing. */
function setup({ n = 2, hands = [], purses = [], shelves = [], phase = 'play', discard = [] } = {}) {
  const seats = Array.from({ length: n }, (_, i) => ({ name: 'p' + i, kind: 'human' }));
  const { state } = newGame({ seats, seed: 7 });
  state.turn = 0;
  state.phase = phase;
  state.discard = [...discard];
  const used = new Set(discard);
  const take = list => (list || []).map(id => { assert.ok(!used.has(id), 'card used twice ' + id); used.add(id); return id; });
  for (let i = 0; i < n; i++) {
    state.hands[i] = take(hands[i]);
    state.purses[i] = take(purses[i]);
    for (const k of SETS) {
      const x = (shelves[i] || {})[k] || [];
      const list = Array.isArray(x) ? x : x.cards;
      state.shelves[i][k] = {
        cards: take(list),
        boost: x.boost === undefined ? null : take([x.boost])[0],
        luxury: x.luxury === undefined ? null : take([x.luxury])[0],
      };
    }
  }
  state.deck = CARDS.map(c => c.id).filter(id => !used.has(id));
  assert.ok(audit(state).ok);
  return state;
}

function step(state, action, seat = whoActs(state)) {
  const r = apply(state, seat, action);
  assert.ok(r.ok, `${JSON.stringify(action)}: ${r.error}`);
  assert.ok(audit(r.state).ok, 'audit after ' + action.t);
  return r;
}
const run = (state, ...actions) => actions.reduce((s, a) => step(s, a).state, state);
const refused = (state, action, seat = whoActs(state)) => assert.equal(apply(state, seat, action).ok, false, JSON.stringify(action));
const trick = (card, more = {}) => ({ t: 'trick', card, ...more });
const accept = { t: 'accept' };
const block = card => ({ t: 'block', card });
const pay = (...cards) => ({ t: 'pay', cards });

test('the deck: 123 cards with fixed ids', () => {
  assert.equal(CARDS.length, 123);
  CARDS.forEach((c, i) => assert.equal(c.id, i));
  assert.equal(card(5), CARDS[5]);
  const by = t => CARDS.filter(c => c.type === t).map(c => c.id);
  assert.deepEqual([by('good').length, by('mixed').length, by('joker').length, by('coin').length, by('trick').length], [40, 11, 3, 25, 44]);
  assert.deepEqual([by('good')[0], by('mixed')[0], by('joker')[0], by('coin')[0], by('trick')[0]], [0, 40, 51, 54, 79]);
  assert.deepEqual(ids('boost'), [118, 119, 120]);
  assert.deepEqual(ids('luxury'), [121, 122]);
  assert.deepEqual(ids('restock'), [115, 116, 117]);
  assert.deepEqual(VETO, [89, 90, 91, 92, 93]);
  assert.deepEqual(coins(8), [78]);
  assert.deepEqual(split('lamps', 'gems'), [47]);
  assert.equal(SET.clocks.fees.length, 4);
  assert.ok(GAME.id && GAME.title);
});

test('new game: five cards each, deterministic, audited', () => {
  const seats = [{ name: 'a', kind: 'human' }, { name: 'b', kind: 'bot', level: 'tough' }, { name: 'c', kind: 'bot' }];
  const a = newGame({ seats, seed: 42 });
  assert.deepEqual(a, newGame({ seats, seed: 42 }));
  assert.notDeepEqual(a.state.deck, newGame({ seats, seed: 43 }).state.deck);
  assert.deepEqual(a.state.hands.map(h => h.length), [5, 5, 5]);
  assert.equal(a.state.deck.length, 108);
  assert.deepEqual(audit(a.state), { ok: true, total: 123, missing: [], repeated: [] });
  const bad = structuredClone(a.state);
  bad.deck[0] = bad.deck[1];
  assert.equal(audit(bad).ok, false);
});

test('views hide other hands, the deck and the rng; events hide drawn cards', () => {
  const s = setup({ hands: [[0], [1]], phase: 'draw' });
  const v = viewFor(s, 0);
  assert.deepEqual(v.hand, [0]);
  assert.deepEqual(v.handCounts, [1, 1]);
  for (const key of ['deck', 'rng', 'hands', 'idle']) assert.equal(key in v, false);
  const nobody = viewFor(s, -1);
  assert.equal(nobody.you, -1);
  assert.deepEqual(nobody.hand, []);
  const r = step(s, { t: 'draw' });
  assert.equal(r.events[0].cards.length, 2);
  assert.equal(eventsFor(r.events, 1)[0].cards, null);
  assert.equal(eventsFor(r.events, -1)[0].cards, null);
  assert.equal(eventsFor(r.events, 0)[0].cards.length, 2);
  assert.equal(r.events[0].cards.length, 2);
});

test('apply never changes its input', () => {
  const s = setup({ hands: [[ALL[0]]], shelves: [{ gems: [GEMS[0]] }, {}], purses: [[], [coins(5)[0]]] });
  const before = JSON.stringify(s);
  run(s, trick(ALL[0], { set: 'gems' }), pay(coins(5)[0]));
  assert.equal(JSON.stringify(s), before);
});

test('draw 2, or 5 with an empty hand, and nothing extra mid turn', () => {
  assert.equal(run(setup({ hands: [[0]], phase: 'draw' }), { t: 'draw' }).hands[0].length, 3);
  assert.equal(run(setup({ phase: 'draw' }), { t: 'draw' }).hands[0].length, 5);
  const s = run(setup({ hands: [[0]] }), { t: 'good', card: 0, as: 'maps' });
  assert.equal(s.hands[0].length, 0);
  refused(s, { t: 'draw' });
});

test('three plays only; moving a wild is free, even at 0 plays', () => {
  const w = split('maps', 'tea')[0];
  let s = setup({ hands: [[coins(1)[0], coins(1)[1], w, coins(1)[2]]] });
  s = run(s, { t: 'purse', card: coins(1)[0] }, { t: 'purse', card: coins(1)[1] }, { t: 'good', card: w, as: 'maps' });
  assert.equal(s.plays, 0);
  refused(s, { t: 'purse', card: coins(1)[2] });
  s = run(s, { t: 'move', card: w, as: 'tea' });
  assert.deepEqual(s.shelves[0].tea.cards, [w]);
  assert.equal(s.phase, 'play');
  refused(s, { t: 'move', card: w, as: 'gems' });
  refused(s, { t: 'draw' }, 1);
});

test('deeds cannot be banked, open deeds least of all', () => {
  const s = setup({ hands: [[0, OPEN[0]]] });
  refused(s, { t: 'purse', card: 0 });
  refused(s, { t: 'purse', card: OPEN[0] });
});

test('hand limit: discard down to exactly 7', () => {
  const hand = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let s = run(setup({ hands: [hand] }), { t: 'end' });
  assert.equal(s.phase, 'discard');
  refused(s, { t: 'discard', cards: [0] });
  refused(s, { t: 'discard', cards: [0, 0] });
  refused(s, { t: 'discard', cards: [0, 50] });
  s = run(s, { t: 'discard', cards: [0, 1] });
  assert.equal(s.hands[0].length, 7);
  assert.equal(s.turn, 1);
  assert.equal(s.phase, 'draw');
  assert.equal(run(setup({ hands: [hand.slice(0, 7)] }), { t: 'end' }).turn, 1);
});

test('foreclosure takes a loose deed only, and the user places a wild', () => {
  const w = split('maps', 'tea')[0];
  const s = setup({ hands: [[PINCH[0]]], shelves: [{}, { tea: [w], maps: [MAPS[0], MAPS[1], MAPS[2]] }] });
  refused(s, trick(PINCH[0], { target: 1, take: MAPS[2] }));
  refused(s, trick(PINCH[0], { target: 0, take: w }));
  const after = run(s, trick(PINCH[0], { target: 1, take: w, as: 'maps' }), accept);
  assert.deepEqual(after.shelves[0].maps.cards, [w]);
  assert.equal(after.phase, 'play');
  assert.equal(after.placing.length, 0);
});

test('asset swap: the target places the wild they receive', () => {
  const w = split('maps', 'tea')[0];
  let s = setup({ hands: [[SWAP[0]]], shelves: [{ tea: [w] }, { gems: [GEMS[0]], tea: [TEA[0]] }] });
  s = run(s, trick(SWAP[0], { target: 1, take: GEMS[0], give: w }), accept);
  assert.equal(s.phase, 'place');
  assert.equal(whoActs(s), 1);
  assert.ok(s.pending);
  assert.deepEqual(s.shelves[1].tea.cards, [TEA[0], w]);
  assert.deepEqual(s.shelves[0].gems.cards, [GEMS[0]]);
  refused(s, { t: 'place', card: w, as: 'gems' });
  s = run(s, { t: 'place', card: w, as: 'maps' });
  assert.deepEqual(s.shelves[1].maps.cards, [w]);
  assert.equal(s.phase, 'play');
  assert.equal(s.pending, null);
});

test('paying from the table: no change, and the receiver places wild deeds', () => {
  const w = split('books', 'clocks')[0];
  const s = setup({
    hands: [[BILL[0]]], shelves: [{ gems: [GEMS[0]] }, { books: [w], tea: [TEA[0]] }], purses: [[], [coins(2)[0]]],
  });
  let t = run(s, trick(BILL[0], { target: 1, set: 'gems' }));
  assert.equal(t.pending.due, 4);
  assert.equal(whoActs(t), 1);
  refused(t, accept);
  refused(t, pay(coins(2)[0]));                          // too small
  refused(t, pay(w, TEA[0]));                            // the tea deed is needless
  refused(t, pay(GEMS[0]));                              // not theirs
  const r = step(t, pay(w));                             // exact
  assert.deepEqual(r.events.find(e => e.e === 'pay'), { e: 'pay', from: 1, to: 0, cards: [w], due: 4 });
  t = r.state;
  assert.equal(t.phase, 'place');
  assert.deepEqual(t.shelves[0].books.cards, [w]);
  t = run(t, { t: 'place', card: w, as: 'clocks' });
  assert.deepEqual(t.shelves[0].clocks.cards, [w]);
  assert.equal(t.phase, 'play');

  refused(run(s, trick(BILL[0], { target: 1, set: 'gems' })), pay(coins(2)[0], TEA[0], w));
});

test('payment check and suggestion', () => {
  const s = setup({
    hands: [[BILL[0]]], shelves: [{ gems: [GEMS[0]] }, { books: [BOOKS[0]], maps: [MAPS[0], MAPS[1]] }],
    purses: [[], [coins(1)[0], coins(5)[0]]],
  });
  const t = run(s, trick(BILL[0], { target: 1, set: 'gems' }));
  const v = viewFor(t, 1);
  assert.deepEqual(suggestPayment(v), [coins(5)[0]]);    // over, with no change
  assert.deepEqual(checkPayment(v, [coins(5)[0]]), { ok: true, total: 5, due: 4 });
  assert.equal(checkPayment(v, [coins(5)[0], coins(1)[0]]).ok, false);
  assert.equal(checkPayment(v, [coins(1)[0]]).total, 1);
  assert.deepEqual(suggestPayment(viewFor(t, 0)), []);
  assert.deepEqual(legalActions(v), [pay(coins(5)[0])]);
  const u = run(t, pay(coins(5)[0]));
  assert.deepEqual(u.purses[0], [coins(5)[0]]);
});

test('short of money: everything goes; an Open Deed never does; nothing means nothing', () => {
  const s = setup({
    hands: [[BILL[0]]], shelves: [{ gems: [GEMS[0]] }, { maps: [MAPS[0]], tea: [OPEN[0]] }], purses: [[], [coins(1)[0]]],
  });
  const t = run(s, trick(BILL[0], { target: 1, set: 'gems' }));
  refused(t, pay(coins(1)[0]));
  refused(t, pay(coins(1)[0], MAPS[0], OPEN[0]));
  const u = run(t, pay(coins(1)[0], MAPS[0]));
  assert.deepEqual(u.shelves[1].tea.cards, [OPEN[0]]);
  assert.deepEqual(u.shelves[0].maps.cards, [MAPS[0]]);

  const none = run(setup({ hands: [[DEBT[0]], [VETO[0]]] }), trick(DEBT[0], { target: 1 }));
  assert.equal(whoActs(none), 1);
  assert.deepEqual(legalActions(viewFor(none, 1)), [block(VETO[0]), accept]);
  const r = step(none, accept);
  assert.deepEqual(r.events[0], { e: 'pay', from: 1, to: 0, cards: [], due: 3 });
  assert.equal(r.state.phase, 'play');
});

test('upgrades can be paid away; a broken set sheds what is left', () => {
  const s = setup({
    hands: [[DEBT[0]]],
    shelves: [{}, { gems: { cards: [GEMS[0], GEMS[1]], boost: BOOST[0], luxury: LUX[0] } }],
  });
  const t = run(s, trick(DEBT[0], { target: 1 }));
  assert.equal(t.pending.due, 6);                        // they hold a complete set
  const a = run(t, pay(LUX[0], BOOST[0]));
  assert.deepEqual(a.purses[0].sort((x, y) => x - y), [BOOST[0], LUX[0]]);
  assert.equal(a.shelves[1].gems.luxury, null);
  const r = step(t, pay(BOOST[0], GEMS[0]));             // Luxury loses its Boost
  assert.equal(r.state.shelves[1].gems.luxury, null);
  assert.ok(r.state.discard.includes(LUX[0]));
  assert.ok(r.events.some(e => e.e === 'broken' && e.seat === 1 && e.set === 'gems'));
  assert.ok(r.events.some(e => e.e === 'upgradelost'));
});

test('debt claim is 3 without a complete set', () => {
  const s = setup({ hands: [[DEBT[0]]], purses: [[], [coins(5)[0]]] });
  assert.equal(run(s, trick(DEBT[0], { target: 1 })).pending.due, 3);
});

test('Veto chains of 1 to 5 against one target', () => {
  for (let n = 1; n <= 5; n++) {
    const mine = VETO.filter((_, i) => i % 2 === 1);
    const theirs = VETO.filter((_, i) => i % 2 === 0);
    let s = setup({ hands: [[PINCH[0], ...mine], theirs], shelves: [{}, { maps: [MAPS[0]] }] });
    s = run(s, trick(PINCH[0], { target: 1, take: MAPS[0] }));
    for (let i = 0; i < n; i++) {
      assert.equal(whoActs(s), i % 2 ? 0 : 1);
      s = run(s, block((i % 2 ? mine : theirs)[Math.floor(i / 2)]));
    }
    const r = step(s, accept);
    const works = n % 2 === 0;
    assert.equal(r.state.shelves[0].maps.cards.length, works ? 1 : 0, 'chain of ' + n);
    assert.equal(r.events.some(e => e.e === 'stopped'), !works);
    assert.equal(r.state.phase, 'play');
    assert.equal(r.state.pending, null);
    assert.equal(r.state.plays, 2);
    assert.equal(r.state.discard.length, n + 1);
  }
});

test('Veto chains of 1 to 5 remove only that target from a Citywide Rent', () => {
  for (let n = 1; n <= 5; n++) {
    const mine = VETO.filter((_, i) => i % 2 === 1);
    const theirs = VETO.filter((_, i) => i % 2 === 0);
    let s = setup({
      n: 3, hands: [[ALL[0], ...mine], theirs, []], shelves: [{ gems: [GEMS[0]] }, {}, {}],
      purses: [[], [coins(4)[0]], [coins(4)[1]]],
    });
    s = run(s, trick(ALL[0], { set: 'gems' }));
    assert.equal(s.pending.target, 1);
    assert.deepEqual(s.pending.queue, [2]);
    for (let i = 0; i < n; i++) s = run(s, block((i % 2 ? mine : theirs)[Math.floor(i / 2)]));
    s = run(s, n % 2 ? accept : pay(coins(4)[0]));
    assert.equal(s.pending.target, 2);
    assert.equal(s.pending.blocks, 0);
    s = run(s, pay(coins(4)[1]));
    assert.equal(s.purses[0].length, n % 2 ? 1 : 2, 'chain of ' + n);
    assert.equal(s.phase, 'play');
  }
});

test('Double Rent: never alone, x2 and x4, each costing a play', () => {
  const base = () => setup({
    hands: [[BILL[0], DOUBLE[0], DOUBLE[1], VETO[0]]], shelves: [{ gems: [GEMS[0]] }, {}],
    purses: [[], [coins(8)[0], coins(5)[0], coins(5)[1]]],
  });
  refused(base(), trick(DOUBLE[0]));
  refused(base(), trick(VETO[0]));
  refused(base(), trick(BILL[0], { target: 1, set: 'gems', double: [DOUBLE[0], DOUBLE[0]] }));
  const two = run(base(), trick(BILL[0], { target: 1, set: 'gems', double: [DOUBLE[0]] }));
  assert.equal(two.pending.due, 8);
  assert.equal(two.plays, 1);
  const four = run(base(), trick(BILL[0], { target: 1, set: 'gems', double: [DOUBLE[0], DOUBLE[1]] }));
  assert.equal(four.pending.due, 16);
  assert.equal(four.plays, 0);
  const late = run(base(), { t: 'purse', card: VETO[0] });
  refused(late, trick(BILL[0], { target: 1, set: 'gems', double: [DOUBLE[0], DOUBLE[1]] }));
  const rents = legalActions(viewFor(base(), 0)).filter(a => a.t === 'trick' && a.card === BILL[0]);
  assert.deepEqual(rents.map(a => a.double.length), [0, 1, 2]);
});

test('rent: fee by cards held plus upgrades; Open Deeds alone earn nothing and complete nothing', () => {
  const s = setup({
    hands: [[BILL[0]]],
    shelves: [{
      maps: [OPEN[0], OPEN[1]], gems: { cards: [GEMS[0], GEMS[1], GEMS[2]], boost: BOOST[0], luxury: LUX[0] },
      tea: [TEA[0], OPEN[2]],
    }, {}],
  });
  const v = viewFor(s, 0);
  assert.deepEqual(shelfInfo(v, 0, 'maps'), { count: 2, size: 2, complete: false, fee: 0, boost: false, luxury: false });
  assert.deepEqual(shelfInfo(v, 0, 'gems'), { count: 3, size: 2, complete: true, fee: 13, boost: true, luxury: true });
  assert.equal(shelfInfo(v, 0, 'tea').fee, 2);
  assert.equal(v.complete[0], 1);
  refused(s, trick(BILL[0], { target: 1, set: 'maps' }));
});

test('upgrade cards need a complete set, Boost first, one each', () => {
  let s = setup({ hands: [[BOOST[0], BOOST[1], LUX[0]]], shelves: [{ gems: [GEMS[0], GEMS[1]], tea: [TEA[0]] }, {}] });
  refused(s, trick(LUX[0], { set: 'gems' }));
  refused(s, trick(BOOST[0], { set: 'tea' }));
  s = run(s, trick(BOOST[0], { set: 'gems' }));
  refused(s, trick(BOOST[1], { set: 'gems' }));
  s = run(s, trick(LUX[0], { set: 'gems' }));
  assert.deepEqual([s.shelves[0].gems.boost, s.shelves[0].gems.luxury, s.plays], [BOOST[0], LUX[0], 1]);
});

test('moving a wild out breaks a set and discards its upgrades', () => {
  const w = split('lamps', 'gems')[0];
  const s = setup({ shelves: [{ gems: { cards: [GEMS[0], w], boost: BOOST[0] } }, {}] });
  const r = step(s, { t: 'move', card: w, as: 'lamps' });
  assert.equal(r.state.shelves[0].gems.boost, null);
  assert.ok(r.state.discard.includes(BOOST[0]));
  assert.deepEqual(r.events.map(e => e.e), ['move', 'broken', 'upgradelost']);
});

test('extra cards on a complete set are safe from Foreclosure and Asset Swap', () => {
  const s = setup({
    hands: [[PINCH[0], SWAP[0]]], shelves: [{ tea: [TEA[0]] }, { gems: [GEMS[0], GEMS[1], GEMS[2]] }],
  });
  refused(s, trick(PINCH[0], { target: 1, take: GEMS[2] }));
  refused(s, trick(SWAP[0], { target: 1, take: GEMS[2], give: TEA[0] }));
});

test('Takeover: cards and upgrades move, duplicates are discarded, and it can win', () => {
  const s = setup({
    hands: [[HAUL[0]], [VETO[0]]],
    shelves: [
      { maps: [MAPS[0], MAPS[1]], tea: [TEA[0], TEA[1], TEA[2]] },
      { gems: { cards: [GEMS[0], GEMS[1]], boost: BOOST[0] } },
    ],
  });
  refused(s, trick(HAUL[0], { target: 1, set: 'maps' }));
  const t = run(s, trick(HAUL[0], { target: 1, set: 'gems' }));
  const r = step(t, accept);
  assert.equal(r.state.phase, 'over');
  assert.equal(r.state.winner, 0);
  assert.equal(r.state.pending, null);
  assert.deepEqual(r.state.shelves[0].gems, { cards: [GEMS[0], GEMS[1]], boost: BOOST[0], luxury: null });
  assert.deepEqual(r.events.at(-1), { e: 'win', seat: 0, reason: 'sets' });
  assert.equal(whoActs(r.state), null);
  refused(r.state, { t: 'end' }, 0);
  assert.deepEqual(legalActions(viewFor(r.state, 0)), []);
  // vetoed, it does nothing
  const stopped = run(t, block(VETO[0]), accept);
  assert.equal(stopped.phase, 'play');
  assert.equal(stopped.shelves[1].gems.cards.length, 2);

  const dup = setup({
    hands: [[HAUL[0]]],
    shelves: [
      { gems: { cards: [GEMS[0], GEMS[1]], boost: BOOST[1] } },
      { gems: { cards: [GEMS[2], split('lamps', 'gems')[0]], boost: BOOST[0] } },
    ],
  });
  const d = run(dup, trick(HAUL[0], { target: 1, set: 'gems' }), accept);
  assert.equal(d.shelves[0].gems.cards.length, 4);
  assert.equal(d.shelves[0].gems.boost, BOOST[1]);
  assert.ok(d.discard.includes(BOOST[0]));
});

test('a Luxury Upgrade absorbs one Takeover', () => {
  const s = setup({
    hands: [[HAUL[0], HAUL[1]]], shelves: [{}, { gems: { cards: [GEMS[0], GEMS[1]], boost: BOOST[0], luxury: LUX[0] } }],
  });
  let t = run(s, trick(HAUL[0], { target: 1, set: 'gems' }), accept);
  assert.deepEqual(t.shelves[1].gems, { cards: [GEMS[0], GEMS[1]], boost: BOOST[0], luxury: null });
  assert.ok(t.discard.includes(LUX[0]));
  t = run(t, trick(HAUL[1], { target: 1, set: 'gems' }), accept);
  assert.equal(t.shelves[0].gems.boost, BOOST[0]);
});

test('a rival can win on your turn, once the received wild is placed', () => {
  const w = split('books', 'clocks')[0];
  const s = setup({
    n: 2,
    hands: [[SWAP[0]]],
    shelves: [
      { books: [w], tea: [TEA[0]] },
      { maps: [MAPS[0], MAPS[1]], gems: [GEMS[0], GEMS[1]], clocks: [CLOCKS[0], CLOCKS[1], CLOCKS[2]], spice: [SPICE[0]] },
    ],
  });
  let t = run(s, trick(SWAP[0], { target: 1, take: SPICE[0], give: w }), accept);
  assert.equal(t.winner, null);                           // not before the wild is placed
  const r = step(t, { t: 'place', card: w, as: 'clocks' });
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.winner, 1);
});

test('a win part way through several targets stops the rest', () => {
  const s = setup({
    n: 3, hands: [[ALL[0]]],
    shelves: [{ maps: [MAPS[0], MAPS[1]], gems: [GEMS[0], GEMS[1]], tea: [TEA[0], TEA[1]] }, { tea: [TEA[2]] }, {}],
    purses: [[], [], [coins(8)[0]]],
  });
  const t = run(s, trick(ALL[0], { set: 'gems' }), pay(TEA[2]));
  assert.equal(t.winner, 0);
  assert.deepEqual(t.purses[2], [coins(8)[0]]);
});

test('Windfall charges 1 per district held, up to 4, and skips those holding none', () => {
  const s = setup({
    n: 4, hands: [[LEVY[0]]],
    shelves: [{}, {}, { maps: [MAPS[0]], tea: [TEA[0]] }, { maps: [MAPS[1]], tea: [TEA[1]], gems: [GEMS[0]], spice: [SPICE[0]], books: [BOOKS[0]] }],
    purses: [[], [coins(1)[0]], [coins(2)[0]], [coins(4)[0]]],
  });
  let t = run(s, trick(LEVY[0]));
  assert.deepEqual([t.pending.target, t.pending.due], [2, 2]);
  t = run(t, pay(coins(2)[0]));
  assert.deepEqual([t.pending.target, t.pending.due], [3, 4]);
  t = run(t, pay(coins(4)[0]));
  assert.equal(t.phase, 'play');
  refused(setup({ hands: [[LEVY[0]]] }), trick(LEVY[0]));
});

test('Fresh Listings draws 3; an action with nothing to act on can only be banked', () => {
  const s = setup({ hands: [[RESTOCK[0], PINCH[0]]] });
  assert.equal(run(s, trick(RESTOCK[0])).hands[0].length, 4);
  refused(s, trick(PINCH[0], { target: 1, take: MAPS[0] }));
  const kinds = legalActions(viewFor(s, 0)).map(a => `${a.t}:${a.card ?? ''}`);
  assert.deepEqual(kinds, [`purse:${RESTOCK[0]}`, `trick:${RESTOCK[0]}`, `purse:${PINCH[0]}`, 'end:']);
});

test('empty deck: the discard pile is shuffled in; with both empty, draw what there is', () => {
  const s = setup({ hands: [[0]], phase: 'draw' });
  s.discard = s.deck.splice(0, s.deck.length - 1);
  const r = step(s, { t: 'draw' });
  assert.deepEqual(r.events.map(e => e.e), ['shuffle', 'draw']);
  assert.equal(r.state.hands[0].length, 3);
  assert.equal(r.state.discard.length, 0);

  const dry = setup({ hands: [[0]], phase: 'draw' });
  dry.hands[1] = dry.deck.splice(0);
  const d = step(dry, { t: 'draw' });
  assert.equal(d.state.hands[0].length, 1);
  assert.equal(d.events[0].n, 0);
});

test('a whole round with no card drawn or played ends the game', () => {
  let s = setup({ n: 2, shelves: [{ maps: [MAPS[0]] }, { gems: [GEMS[0], GEMS[1]] }], phase: 'draw' });
  s.hands[0] = s.deck.splice(0, 5);
  s.hands[1] = s.deck.splice(0, 5);
  s.purses[0] = s.deck.splice(0);
  for (let i = 0; i < 10 && s.phase !== 'over'; i++) {
    s = run(s, { t: 'draw' });
    if (s.phase !== 'over') s = run(s, { t: 'end' });
  }
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 1);
});

test('debugGive moves a card from the deck into a hand', () => {
  const s = setup({});
  const r = debugGive(s, 1, HAUL[0]);
  assert.ok(r.ok && audit(r.state).ok);
  assert.deepEqual(r.state.hands[1], [HAUL[0]]);
  assert.equal(debugGive(r.state, 0, HAUL[0]).ok, false);
});
