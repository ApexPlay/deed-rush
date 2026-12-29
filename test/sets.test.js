import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, SETS, SET } from '../js/cards.js';
import { newGame, apply, shelfInfo, viewFor, audit } from '../js/rules.js';
import { createTable } from '../js/table.js';
import { describe } from '../js/motion.js';

const ids = key => CARDS.filter(c => c.key === key).map(c => c.id);
const split = (a, b) => CARDS.find(c => c.type === 'mixed' && c.sets[0] === a && c.sets[1] === b);
const seats = [{ name: 'a', kind: 'human' }, { name: 'b', kind: 'human' }];

function setup({ hand, shelves = {} }) {
  const { state } = newGame({ seats, seed: 7 });
  state.turn = 0;
  state.phase = 'play';
  state.hands = [[...hand], []];
  for (const [k, cards] of Object.entries(shelves)) state.shelves[0][k] = { cards: [...cards], boost: null, luxury: null };
  const used = new Set([...hand, ...Object.values(shelves).flat()]);
  state.deck = CARDS.map(c => c.id).filter(id => !used.has(id));
  assert.ok(audit(state).ok);
  return state;
}

test('ten shelves for every player', () => {
  assert.equal(SETS.length, 10);
  for (const shelf of newGame({ seats, seed: 1 }).state.shelves) assert.deepEqual(Object.keys(shelf), [...SETS]);
});

test('complete Airports and Utilities refuse upgrades; a city allows them', () => {
  const [boost] = ids('boost');
  for (const [key, ok] of [['planes', false], ['power', false], ['maps', true]]) {
    const s = setup({ hand: [boost], shelves: { [key]: ids(key).slice(0, SET[key].size) } });
    assert.equal(apply(s, 0, { t: 'trick', card: boost, set: key }).ok, ok, key);
  }
});

test('new rents and splits', () => {
  assert.deepEqual([SET.planes.size, [...SET.planes.fees], SET.power.size, [...SET.power.fees]], [4, [1, 3, 5, 8], 2, [2, 5]]);
  assert.deepEqual([ids('planes'), ids('power')], [[32, 33, 34, 35, 36], [37, 38, 39]]);
  assert.deepEqual([['clocks', 'planes'], ['maps', 'power'], ['planes', 'power']].map(([a, b]) => split(a, b).value), [4, 2, 2]);
  const s = setup({ hand: [], shelves: { planes: ids('planes').slice(0, 3), power: ids('power').slice(0, 2) } });
  assert.deepEqual([shelfInfo(viewFor(s, 0), 0, 'planes').fee, shelfInfo(viewFor(s, 0), 0, 'power').fee], [5, 5]);
});

test('Airports and Utilities count towards a win', () => {
  const planes = ids('planes').slice(0, 4);
  const s = setup({ hand: [planes[3]], shelves: { planes: planes.slice(0, 3), power: ids('power').slice(0, 2), maps: ids('maps').slice(0, 2) } });
  const r = apply(s, 0, { t: 'good', card: planes[3], as: 'planes' });
  assert.equal(r.state.winner, 0);
});

test('a saved game from the eight-set version is refused', () => {
  const table = createTable({ seats, seed: 5 });
  const saved = table.snapshot();
  table.destroy();
  assert.throws(() => createTable({ saved: saved.replaceAll('"v":4', '"v":3') }), /cannot be read/);
});

test('every deed has a unique full name, no other card a street, and the log reads city then street', () => {
  const goods = CARDS.filter(c => c.type === 'good');
  assert.equal(new Set(goods.map(c => c.full)).size, goods.length);
  for (const c of goods) assert.equal(c.full, `${SET[c.key].name}, ${c.street}`);
  assert.ok(CARDS.every(c => c.type === 'good' || !c.street));
  assert.equal(describe({ e: 'good', seat: 0, card: 0, as: 'maps' }, { seats }), 'a lays San Diego, Harbor Drive.');
});
