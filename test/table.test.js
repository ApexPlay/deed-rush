import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable } from '../js/table.js';
import { legalActions, whoActs } from '../js/rules.js';

function fakeClock() {
  let now = 0, next = 1;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout: (fn, ms) => { timers.set(next, { fn, at: now + ms }); return next++; },
    clearTimeout: id => { timers.delete(id); },
    pending: () => timers.size,
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
  };
}

const humans = [{ name: 'a', kind: 'human' }, { name: 'b', kind: 'human' }];
const bots = [{ name: 'a', kind: 'bot', level: 'normal' }, { name: 'b', kind: 'bot', level: 'tough' }];
const limits = { turn: 90000, answer: 30000 };
const turnOf = table => table.view(-1).turn;

test('acts, refuses stale or wrong actions, and tells each seat only its own cards', () => {
  const clock = fakeClock();
  const table = createTable({ seats: humans, seed: 5, clock });
  const seat = turnOf(table);
  const heard = [];
  table.subscribe(seat, (v, ev) => heard.push([v, ev]));
  const other = [];
  const off = table.subscribe(1 - seat, (v, ev) => other.push(ev));
  assert.equal(heard.length, 0);
  assert.equal(table.act(seat, { t: 'draw' }, 3).ok, false);
  assert.equal(table.act(1 - seat, { t: 'draw' }, 0).ok, false);
  assert.equal(table.act(seat, { t: 'draw' }, 0).ok, true);
  assert.equal(heard[0][0].hand.length, 7);
  assert.equal(heard[0][0].seq, 1);
  assert.equal(heard[0][1][0].cards.length, 2);
  assert.equal(other[0][0].cards, null);
  assert.equal(table.view(-1).you, -1);
  assert.equal(table.view(seat).deadline, null);
  assert.equal(table.debug, null);
  off();
  table.act(seat, { t: 'end' }, 1);
  assert.equal(other.length, 1);
  table.destroy();
  assert.equal(table.act(1 - seat, { t: 'draw' }).ok, false);
  assert.equal(clock.pending(), 0);
});

test('a subscriber that acts from inside a notice still hears things in order', () => {
  const table = createTable({ seats: humans, seed: 5, clock: fakeClock() });
  const seat = turnOf(table);
  const seen = [];
  table.subscribe(seat, v => { if (v.seq === 1) table.act(seat, { t: 'end' }, 1); });
  table.subscribe(-1, v => seen.push(v.seq));
  table.act(seat, { t: 'draw' });
  assert.deepEqual(seen, [1, 2]);
});

test('bots wait 600 to 900 ms a step, or 250 when fast', () => {
  for (const [pace, low, high] of [['normal', 599, 901], ['fast', 249, 251]]) {
    const clock = fakeClock();
    const table = createTable({ seats: bots, seed: 9, pace, clock });
    clock.advance(low);
    assert.equal(table.view(-1).seq, 0);
    clock.advance(high - low);
    assert.equal(table.view(-1).seq, 1);
    clock.advance(10 * 60 * 1000);
    assert.equal(table.view(-1).phase, 'over');
    table.destroy();
  }
});

test('a turn that runs out is ended, and each action restarts the clock', () => {
  const clock = fakeClock();
  const table = createTable({ seats: humans, seed: 5, limits, clock });
  const seat = turnOf(table);
  assert.equal(table.view(seat).deadline, 90000);
  clock.advance(60000);
  assert.equal(table.view(seat).deadline, 30000);
  table.act(seat, { t: 'draw' });
  assert.equal(table.view(seat).deadline, 90000);
  clock.advance(90000);
  const v = table.view(seat);
  assert.equal(v.turn, 1 - seat);
  assert.equal(v.hand.length, 7);
  clock.advance(90000);                                   // drawn for them, then ended
  assert.equal(turnOf(table), seat);
  table.destroy();
});

test('an auto seat is played by the computer', () => {
  const clock = fakeClock();
  const table = createTable({ seats: humans, seed: 5, limits, clock });
  const seat = turnOf(table);
  table.setAuto(seat, true);
  assert.deepEqual(table.view(-1).auto, [seat === 0, seat === 1]);
  assert.equal(table.view(-1).deadline, null);
  clock.advance(901);
  assert.equal(table.view(-1).seq, 1);
  table.setAuto(seat, false);
  clock.advance(901);
  assert.equal(table.view(-1).seq, 1);
  assert.equal(table.view(-1).deadline, 90000 - 901);
  table.destroy();
});

test('snapshot resumes the same game; a bad one throws', () => {
  const clock = fakeClock();
  const a = createTable({ seats: bots, seed: 11, pace: 'fast', clock });
  clock.advance(5000);
  const saved = a.snapshot();
  a.destroy();
  const b = createTable({ saved, clock: fakeClock() });
  assert.equal(b.snapshot(), saved);
  b.destroy();
  for (const bad of ['', 'nonsense', '{}', saved.replace('"deck":[', '"deck":[999,')])
    assert.throws(() => createTable({ saved: bad, clock }), /cannot be read/);
});

test('debug shows the draw order and can hand out a card', () => {
  const table = createTable({ seats: humans, seed: 5, debug: true, clock: fakeClock() });
  const info = table.debug.info();
  assert.equal(info.seed, 5);
  assert.equal(info.deck.length, 102);
  assert.ok(info.audit.ok);
  const seat = turnOf(table);
  assert.equal(table.debug.give(seat, info.deck.at(-1)).ok, true);
  assert.ok(table.view(seat).hand.includes(info.deck.at(-1)));
  table.act(seat, { t: 'draw' });
  assert.deepEqual(table.view(seat).hand.slice(-2), info.deck.slice(0, 2));
  assert.equal(legalActions(table.view(seat)).at(-1).t, 'end');
  assert.equal(whoActs(table.view(seat)), seat);
  table.destroy();
});
