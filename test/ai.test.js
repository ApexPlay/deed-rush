import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, SETS } from '../js/cards.js';
import { newGame, apply, viewFor, legalActions, whoActs, audit } from '../js/rules.js';
import { choose } from '../js/ai.js';

function stream(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(game, seats) {
  const levels = Array.from({ length: seats }, (_, i) => ((game + i) % 2 ? 'tough' : 'normal'));
  const random = stream(game + 1000);
  let { state } = newGame({ seed: game * 7919 + 1, seats: levels.map((level, i) => ({ name: 'b' + i, kind: 'bot', level })) });
  let turns = 1, slowest = 0, reason = null;
  for (let n = 0; state.phase !== 'over'; n++) {
    assert.ok(n < 6000, `game ${game} does not end`);
    const seat = whoActs(state);
    const view = viewFor(state, seat);
    const from = performance.now();
    const action = choose(view, levels[seat], random);
    slowest = Math.max(slowest, performance.now() - from);
    const r = apply(state, seat, action);
    assert.ok(r.ok, `game ${game}: ${JSON.stringify(action)} in ${state.phase}: ${r.error}`);
    state = r.state;
    assert.ok(audit(state).ok, `game ${game}: cards lost after ${action.t}`);
    for (const e of r.events) {
      if (e.e === 'turn') turns++;
      if (e.e === 'win') reason = e.reason;
    }
  }
  return { turns, slowest, reason, state, levels };
}

test('200 bot games finish, keep every card, and stay short', () => {
  const bySize = {};
  const times = [];
  let perPlayer = 0, stuck = 0;
  const wins = { normal: 0, tough: 0 };
  for (let game = 0; game < 200; game++) {
    const seats = 2 + (game % 4);
    const r = play(game, seats);
    (bySize[seats] ||= []).push(r.turns / seats);
    perPlayer += r.turns / seats;
    times.push(r.slowest);
    if (r.reason === 'stuck') stuck++;
    wins[r.levels[r.state.winner]]++;
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const report = Object.entries(bySize)
    .map(([n, a]) => `${n}p mean ${mean(a).toFixed(1)} max ${Math.max(...a).toFixed(1)}`).join('; ');
  times.sort((a, b) => a - b);
  console.log(`turns per player: ${(perPlayer / 200).toFixed(1)} (${report}); stuck ${stuck}; wins ${JSON.stringify(wins)}; `
    + `slowest choice median-game ${times[100].toFixed(1)} ms, worst ${times[199].toFixed(1)} ms`);
  assert.ok(perPlayer / 200 < 40);
});

test('every listed action is accepted by the engine', () => {
  for (let game = 0; game < 12; game++) {
    const seats = 2 + (game % 4);
    const random = stream(game + 5);
    let { state } = newGame({ seed: game + 99, seats: Array.from({ length: seats }, () => ({ name: 'x', kind: 'bot', level: 'normal' })) });
    for (let n = 0; n < 400 && state.phase !== 'over'; n++) {
      const seat = whoActs(state);
      const view = viewFor(state, seat);
      for (const a of legalActions(view)) {
        const r = apply(state, seat, a);
        assert.ok(r.ok && audit(r.state).ok, `${JSON.stringify(a)}: ${r.error}`);
      }
      state = apply(state, seat, choose(view, 'normal', random)).state;
    }
  }
});

test('choose answers only for its own decision', () => {
  const { state } = newGame({ seed: 1, seats: [{ name: 'a', kind: 'bot' }, { name: 'b', kind: 'bot' }] });
  assert.equal(choose(viewFor(state, 1 - state.turn), 'normal', () => 0.5), null);
  assert.equal(choose(viewFor(state, -1), 'normal', () => 0.5), null);
  assert.deepEqual(choose(viewFor(state, state.turn), 'tough', () => 0.5), { t: 'draw' });
});

function position({ hand, mine = {}, theirs = {} }) {
  const { state } = newGame({ seed: 3, seats: [{ name: 'a', kind: 'bot' }, { name: 'b', kind: 'bot' }] });
  const used = new Set(hand);
  [mine, theirs].forEach((shelves, i) => {
    for (const k of SETS) {
      const cards = shelves[k] || [];
      cards.forEach(id => used.add(id));
      state.shelves[i][k] = { cards, boost: null, luxury: null };
    }
  });
  state.turn = 0;
  state.phase = 'play';
  state.hands = [hand, []];
  state.deck = CARDS.map(c => c.id).filter(id => !used.has(id));
  return state;
}
const ids = key => CARDS.filter(c => c.key === key).map(c => c.id);

test('takes a win when one is there', () => {
  const [maps, gems, haul, tea] = ['maps', 'gems', 'haul', 'tea'].map(ids);
  for (const level of ['normal', 'tough']) {
    const s = position({ hand: [haul[0], 54], mine: { maps: maps.slice(0, 2), tea: tea.slice(0, 3) }, theirs: { gems: gems.slice(0, 2) } });
    const a = choose(viewFor(s, 0), level, stream(1));
    assert.equal(a.t, 'trick');
    assert.equal(a.card, haul[0]);
  }
  // two steps: move a wild off a full set's surplus, then lay the last deed
  const wild = CARDS.find(c => c.type === 'mixed' && c.sets[0] === 'maps').id;
  let s = position({ hand: [tea[2]], mine: { maps: [maps[0], maps[1], wild], tea: [tea[0]], gems: gems.slice(0, 2) } });
  for (let i = 0; i < 4 && s.phase !== 'over'; i++) s = apply(s, 0, choose(viewFor(s, 0), 'tough', stream(2))).state;
  assert.equal(s.winner, 0);
});

test('keeps its only Veto in hand', () => {
  const s = position({ hand: [ids('block')[0]] });
  assert.deepEqual(choose(viewFor(s, 0), 'tough', stream(1)), { t: 'end' });
});
