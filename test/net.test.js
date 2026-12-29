import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, createRoom, joinRoom, resumeRoom } from '../js/net.js';

// ---------- doubles ----------
const tick = () => new Promise(done => setImmediate(done));

function fakeClock() {
  let now = 0, next = 1;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) { timers.set(next, { at: now + ms, fn }); return next++; },
    clearTimeout(id) { timers.delete(id); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
        await tick();
      }
      now = end;
      await tick();
    },
    stop() { timers.clear(); }
  };
}

function fakeStorage() {
  const data = new Map();
  return {
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: k => { data.delete(k); }
  };
}

// An in-memory transport with the same shape as peer.js's connect.
function fakeNetwork() {
  const hosts = new Map(), guests = [];
  function pair(log) {
    let open = true;
    const make = () => ({ text: () => {}, closed: () => {} });
    const a = make(), b = make();
    const shut = () => {
      if (!open) return;
      open = false;
      queueMicrotask(() => { a.closed(); b.closed(); });
    };
    const end = (mine, other, sent) => ({
      send(text) {
        if (!open) return;
        sent?.push(text);
        queueMicrotask(() => other.text(text));
      },
      close: shut,
      onText(fn) { mine.text = fn; },
      onClose(fn) { mine.closed = fn; }
    });
    return { toHost: end(b, a, log), toGuest: end(a, b), shut };
  }
  return {
    guests,
    connect(opts) {
      if (opts.role === 'host') {
        hosts.set(opts.code, opts);
        return { retry() {}, stop() {} };
      }
      const g = {
        inbox: [], shut: null,
        dial() {
          const host = hosts.get(opts.code);
          const p = pair();
          g.shut = p.shut;
          const link = {
            ...p.toHost,
            onText(fn) { p.toHost.onText(text => { g.inbox.push(text); fn(text); }); }
          };
          host.onLink(p.toGuest);
          opts.onLink(link);
        }
      };
      guests.push(g);
      queueMicrotask(g.dial);
      return { retry() {}, stop() {} };
    },
    raw(code) {
      const p = pair(), got = [];
      let closed = false;
      hosts.get(code).onLink(p.toGuest);
      p.toHost.onText(text => got.push(JSON.parse(text)));
      p.toHost.onClose(() => { closed = true; });
      return { send: m => p.toHost.send(typeof m === 'string' ? m : JSON.stringify(m)), got, closed: () => closed };
    }
  };
}

// ---------- a room with three guests ----------
function watch(room) {
  const seen = { room, updates: [], refused: [], closed: null, session: null };
  room.on('start', session => {
    seen.session = session;
    session.on(e => (e.type === 'refused' ? seen.refused : seen.updates).push(e));
  });
  room.on('closed', reason => { seen.closed = reason; });
  return seen;
}

async function setup(start = true) {
  const net = fakeNetwork(), clock = fakeClock(), storage = fakeStorage();
  const host = watch(createRoom({ name: 'Ann', connect: net.connect, clock, storage }));
  const code = host.room.lobby().code;
  const join = async (name, store = fakeStorage()) => {
    const seen = watch(joinRoom({ code, name, connect: net.connect, clock, storage: store }));
    seen.storage = store;
    await tick();
    seen.wire = net.guests.at(-1);
    return seen;
  };
  const guests = [await join('Bo'), await join('Cy'), await join('Di')];
  host.room.setSeat(4, { kind: 'closed' });
  if (start) { host.room.start(); await tick(); }
  return { net, clock, storage, host, guests, code, join };
}

const players = t => [t.host, ...t.guests];
const viewOf = p => p.session.view();
async function act(p, action) { p.session.act(action); await tick(); }
const current = t => players(t).find(p => viewOf(p).you === viewOf(t.host).turn);

function checkPrivacy(t) {
  const hands = players(t).map(p => [viewOf(p).you, viewOf(p).hand]);
  for (const guest of t.guests) {
    const you = viewOf(guest).you;
    const message = guest.wire.inbox.map(s => JSON.parse(s)).findLast(m => m.t === 'view');
    assert.equal(message.view.you, you);
    for (const text of guest.wire.inbox) {
      const m = JSON.parse(text);
      assert.doesNotMatch(text, /"(hands|deck|rng|snapshot|token|key)":/);
      if (m.t !== 'view') continue;
      assert.equal(m.view.hand.length, m.view.handCounts[m.view.you]);
      for (const e of m.events) if (e.e === 'draw' && e.seat !== m.view.you) assert.equal(e.cards, null);
    }
    const latest = JSON.stringify(message);
    for (const [seat, hand] of hands) {
      if (seat !== you && hand.length > 1) assert.ok(!latest.includes(JSON.stringify(hand)), `seat ${you} saw hand ${seat}`);
      if (seat !== you) assert.ok(!hand.some(id => message.view.hand.includes(id)));
    }
  }
}

test('room codes are cleaned', () => {
  assert.equal(cleanCode(' abc-234 '), 'ABC234');
  assert.equal(cleanCode('https://example.test/game/#room=ABC234'), 'ABC234');
  for (const bad of ['', 'ABC23', 'ABC2345', 'ABC10O', null, 7]) assert.equal(cleanCode(bad), null);
});

test('three guests join, a fifth is refused, and the game starts for everyone', async () => {
  const t = await setup(false);
  assert.deepEqual(t.host.room.lobby().seats.map(s => s.kind), ['host', 'guest', 'guest', 'guest', 'closed']);
  assert.deepEqual(t.guests.map(g => g.room.lobby().you), [1, 2, 3]);
  const late = await t.join('Ed');
  assert.equal(late.closed, 'That room is full.');
  t.host.room.start();
  await tick();
  for (const p of players(t)) {
    assert.equal(p.session.online, true);
    assert.equal(p.session.handover, null);
    assert.equal(p.session.debug, null);
    assert.equal(typeof p.session.ready, 'function');
    assert.equal(viewOf(p).v, 4);
    assert.equal(viewOf(p).hand.length, 5);
  }
  checkPrivacy(t);
  const after = await t.join('Flo');
  assert.equal(after.closed, 'That game has already started.');
});

test('turns are relayed, views stay private and a stale seq is refused', async () => {
  const t = await setup();
  // one round only, so that nobody goes over the hand limit whoever starts
  for (let turn = 0; turn < 4; turn++) {
    const p = current(t), before = viewOf(t.host).seq;
    p.session.act({ t: 'draw' });
    // two taps before the answer comes back carry the same seq: the second is refused
    if (p !== t.host) p.session.act({ t: 'draw' });
    await tick();
    assert.equal(viewOf(t.host).seq, before + 1);
    assert.equal(viewOf(p).seq, before + 1);
    assert.equal(p.refused.length, p === t.host ? 0 : 1);
    checkPrivacy(t);
    await act(p, { t: 'end' });
    assert.equal(viewOf(t.host).seq, before + 2);
    checkPrivacy(t);
  }
});

test('bad messages are dropped and twenty of them close the link', async () => {
  const t = await setup(false);
  const old = t.net.raw(t.code);
  old.send({ t: 'hello', proto: 3, key: 'a'.repeat(32), name: 'Old' });
  await tick();
  assert.deepEqual(old.got, [{ t: 'old' }]);

  const junk = t.net.raw(t.code);
  const bad = ['{', 'null', '[]', { t: 'nope' }, { t: 'act', game: 1, seq: 0, action: { t: 'draw' } },
    { t: 'hello', proto: 4, key: 'short' }, 'x'.repeat(70000)];
  for (let i = 0; i < 19; i++) junk.send(bad[i % bad.length]);
  await tick();
  assert.equal(junk.closed(), false);
  junk.send('{');
  await tick();
  assert.equal(junk.closed(), true);
  assert.equal(t.host.room.lobby().seats[1].online, true);
});

test('actions are checked field by field, with double as a short array and place allowed', async () => {
  const t = await setup(false);
  t.host.room.setSeat(3, { kind: 'open' });
  const spy = t.net.raw(t.code);
  spy.send({ t: 'hello', proto: 4, key: 'b'.repeat(32), name: 'Spy' });
  await tick();
  t.host.room.start();
  await tick();
  const say = async action => {
    spy.got.length = 0;
    spy.send({ t: 'act', game: 1, seq: 999999, action });
    await tick();
    return spy.got.some(m => m.t === 'no');
  };
  assert.equal(await say({ t: 'place', card: 43, as: 'tea' }), true);
  assert.equal(await say({ t: 'trick', card: 94, target: 0, set: 'tea', double: [106, 107] }), true);
  for (const action of [{ t: 'trick', card: 94, double: 106 }, { t: 'trick', card: 94, double: [106, 107, 108] },
    { t: 'trick', card: 94, double: [200] }, { t: 'trick', card: 94, double: null }, { t: 'box' }]) {
    assert.equal(await say(action), false, JSON.stringify(action));
  }
});

test('a dropped guest is played by the computer and takes the seat back with the same key', async () => {
  const t = await setup();
  const [bo] = t.guests;
  const seat = viewOf(bo).you;
  bo.wire.shut();
  await tick();
  assert.equal(t.host.room.lobby().seats[1].online, false);
  await t.clock.advance(29000);
  assert.equal(viewOf(t.host).auto[seat], false);
  await t.clock.advance(2000);
  assert.equal(viewOf(t.host).auto[seat], true);
  bo.wire.dial();
  await tick();
  assert.equal(t.host.room.lobby().seats[1].online, true);
  assert.equal(viewOf(t.host).auto[seat], false);
  assert.equal(viewOf(bo).auto[seat], false);

  // after a reload the same storage gives the same key and the same seat
  bo.wire.shut();
  await tick();
  const back = watch(resumeRoom({ connect: t.net.connect, clock: t.clock, storage: bo.storage }));
  await tick();
  assert.equal(back.room.lobby().you, 1);
  assert.equal(viewOf(back).you, seat);
  assert.deepEqual(viewOf(back).hand, viewOf(bo).hand);
});

test('the host resumes with the same code and hands, and leaving ends the game', async () => {
  const t = await setup();
  const hands = players(t).map(p => viewOf(p).hand);
  t.clock.stop();
  t.guests.forEach(g => g.wire.shut());
  await tick();
  const clock = fakeClock();
  const host = watch(resumeRoom({ connect: t.net.connect, clock, storage: t.storage }));
  await tick();
  assert.equal(host.room.lobby().code, t.code);
  assert.equal(host.room.lobby().playing, true);
  assert.deepEqual(viewOf(host).hand, hands[0]);
  t.guests.forEach(g => g.wire.dial());
  await tick();
  t.guests.forEach((g, i) => assert.deepEqual(viewOf(g).hand, hands[i + 1]));
  checkPrivacy({ host, guests: t.guests });

  host.room.leave();
  await tick();
  for (const g of t.guests) assert.equal(g.closed, 'The host ended the game.');
  assert.equal(resumeRoom({ connect: t.net.connect, clock, storage: t.storage }), null);
});
