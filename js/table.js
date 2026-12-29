// The authority that runs one game: applies actions, drives computer seats and clocks, tells subscribers.

import { newGame, apply, viewFor, eventsFor, whoActs, legalActions, audit, debugGive } from './rules.js';
import { choose } from './ai.js';

const realClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: id => globalThis.clearTimeout(id),
};

function restore(saved) {
  let data;
  try {
    data = JSON.parse(saved);
    const s = data.state;
    const n = s.seats.length;
    const sound = data.v === 3 && s.v === 3 && n >= 2 && n <= 5 && s.hands.length === n && s.purses.length === n
      && s.shelves.length === n && Number.isInteger(s.seq) && Number.isInteger(s.rng)
      && ['draw', 'play', 'answer', 'place', 'discard', 'over'].includes(s.phase) && audit(s).ok;
    if (!sound) throw new Error('shape');
    viewFor(s, 0);
    whoActs(s);
  } catch {
    throw new Error('the saved game cannot be read');
  }
  return data;
}

export function createTable({ seats, seed, saved, pace = 'normal', limits = null, clock = realClock, debug = false } = {}) {
  const loaded = saved === undefined || saved === null ? null : restore(saved);
  let state = loaded ? loaded.state : newGame({ seats, seed }).state;
  const firstSeed = loaded ? loaded.seed : seed >>> 0;
  const auto = state.seats.map((_, i) => Boolean(loaded && loaded.auto && loaded.auto[i]));
  const subs = new Set();
  const outbox = [];
  let sending = false;
  let timer = null;
  let timerKey = null;
  let deadline = null;   // clock time at which a person's decision is made for them
  let dead = false;

  // Its own stream, so computer choices never touch the engine's state.
  let noise = (firstSeed ^ 0x9E3779B9 ^ state.seq) >>> 0;
  const random = () => {
    noise = (noise + 0x6D2B79F5) >>> 0;
    let t = noise;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const computer = seat => state.seats[seat].kind === 'bot' || auto[seat];

  function view(seat) {
    const v = viewFor(state, seat);
    v.auto = auto.slice();
    v.deadline = deadline === null ? null : Math.max(0, deadline - clock.now());
    return v;
  }

  function stopTimer() {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    timerKey = null;
    deadline = null;
  }

  function schedule() {
    const seat = dead ? null : whoActs(state);
    if (seat === null) { stopTimer(); return; }
    const bot = computer(seat);
    const key = `${state.seq}:${seat}:${bot}`;
    if (key === timerKey) return;
    stopTimer();
    timerKey = key;
    if (bot) {
      const wait = pace === 'fast' ? 250 : 600 + Math.floor(random() * 301);
      timer = clock.setTimeout(() => { timer = null; step(seat); }, wait);
    } else if (limits) {
      const wait = state.phase === 'answer' || state.phase === 'place' ? limits.answer : limits.turn;
      deadline = clock.now() + wait;
      timer = clock.setTimeout(() => { timer = null; expire(seat); }, wait);
    }
  }

  function flush() {
    if (sending) return;
    sending = true;
    while (outbox.length) {
      const [sub, v, events] = outbox.shift();
      if (!subs.has(sub)) continue;
      try { sub.fn(v, events); } catch (error) { console.error(error); }
    }
    sending = false;
  }

  function commit(result) {
    state = result.state;
    schedule();
    for (const sub of subs) outbox.push([sub, view(sub.seat), eventsFor(result.events, sub.seat)]);
    flush();
  }

  function perform(seat, action) {
    const result = apply(state, seat, action);
    if (result.ok) commit(result);
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  }

  function decide(seat) {
    const level = state.seats[seat].level || 'normal';
    const seen = viewFor(state, seat);
    if (!perform(seat, choose(seen, level, random)).ok) perform(seat, legalActions(seen).at(-1));
  }

  function step(seat) {
    timerKey = null;
    if (!dead && whoActs(state) === seat && computer(seat)) decide(seat);
  }

  function expire(seat) {
    timerKey = null;
    deadline = null;
    if (dead || whoActs(state) !== seat) return;
    if (state.phase === 'answer' || state.phase === 'place') { decide(seat); return; }
    // A turn that ran out is ended for them.
    if (state.phase === 'draw') perform(seat, { t: 'draw' });
    if (state.phase === 'play' && whoActs(state) === seat) perform(seat, { t: 'end' });
    if (state.phase === 'discard' && whoActs(state) === seat) decide(seat);
  }

  const table = {
    act(seat, action, seq) {
      if (dead) return { ok: false, error: 'the table is closed' };
      if (seq !== undefined && seq !== state.seq) return { ok: false, error: 'out of date' };
      return perform(seat, action);
    },
    view,
    debug: debug ? {
      // deck is listed in draw order: the next card comes first
      info: () => ({
        seed: firstSeed, seq: state.seq, phase: state.phase,
        deck: state.deck.slice().reverse(), discard: state.discard.slice(),
        handCounts: state.hands.map(h => h.length), audit: audit(state),
      }),
      give(seat, card) {
        if (dead) return { ok: false, error: 'the table is closed' };
        const result = debugGive(state, seat, card);
        if (result.ok) commit(result);
        return result.ok ? { ok: true } : { ok: false, error: result.error };
      },
    } : null,
    subscribe(seat, fn) {
      const sub = { seat, fn };
      subs.add(sub);
      return () => { subs.delete(sub); };
    },
    setAuto(seat, on) {
      if (!state.seats[seat] || auto[seat] === Boolean(on)) return;
      auto[seat] = Boolean(on);
      schedule();
    },
    snapshot: () => JSON.stringify({ v: 3, seed: firstSeed, auto, state }),
    destroy() {
      dead = true;
      stopTimer();
      subs.clear();
      outbox.length = 0;
    },
  };

  schedule();
  return table;
}
