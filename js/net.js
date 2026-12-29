// Online rooms: the host runs the game and sends each guest only their own view.
// No DOM and no PeerJS here: the transport (peer.js, or a test double) hands strings in and out.
import { GAME, SETS, CARDS } from './cards.js';
import { eventsFor } from './rules.js';
import { createTable } from './table.js';

const PROTO = 4;
const SAVE = GAME.id + '-room';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = new RegExp('^[' + ALPHABET + ']{6}$');
const KEY = /^[0-9a-f]{32}$/;
const MAX_LENGTH = 64 * 1024, MAX_BAD = 20, GRACE = 30000, LINGER = 500;
const LIMITS = { turn: 90000, answer: 30000 };
const BOTS = ['Pip', 'Marlow', 'Juniper', 'Tansy'];
const LEVELS = ['normal', 'tough'];
const KINDS = ['host', 'guest', 'bot', 'open', 'closed'];
const ACTIONS = ['draw', 'good', 'purse', 'move', 'end', 'trick', 'accept', 'block', 'pay', 'discard', 'place'];
const CLOSED = {
  full: 'That room is full.',
  old: 'You and the host have different versions of the game. Both of you reload the page and try again.',
  started: 'That game has already started.',
  bye: 'The host ended the game.'
};

export function cleanCode(text) {
  if (typeof text !== 'string') return null;
  const code = text.replace(/^.*#room=/i, '').replace(/[\s-]/g, '').toUpperCase();
  return CODE.test(code) ? code : null;
}

// ---------- helpers ----------
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const cleanName = (v, fallback) => {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
  return [...s].slice(0, 16).join('') || fallback;
};
function randomBytes(n) { return crypto.getRandomValues(new Uint8Array(n)); }
const hex = n => Array.from(randomBytes(n), b => b.toString(16).padStart(2, '0')).join('');
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => ALPHABET[n % ALPHABET.length]).join('');
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

const realClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: id => clearTimeout(id)
};

function store(storage) {
  const area = () => storage || globalThis.localStorage;
  return {
    load() {
      try { const d = JSON.parse(area().getItem(SAVE)); return isObject(d) ? d : null; } catch { return null; }
    },
    save(data) { try { area().setItem(SAVE, JSON.stringify(data)); } catch { /* private mode or full */ } },
    clear() { try { area().removeItem(SAVE); } catch { /* nothing to do */ } }
  };
}

function safely(fn, arg) {
  try { fn(arg); } catch (e) { queueMicrotask(() => { throw e; }); }
}

// 'start', 'status' and 'closed' are replayed to late subscribers, so nothing is lost after a reload.
function emitter() {
  const subs = {}, last = {};
  return {
    on(type, fn) {
      const set = subs[type] || (subs[type] = new Set());
      set.add(fn);
      if (type in last) {
        const value = last[type];
        queueMicrotask(() => { if (set.has(fn) && last[type] === value) safely(fn, value); });
      }
      return () => { set.delete(fn); };
    },
    emit(type, value) {
      if (type === 'start' || type === 'status' || type === 'closed') last[type] = value;
      for (const fn of [...(subs[type] || [])]) safely(fn, value);
    },
    forget(type) { delete last[type]; }
  };
}

function send(link, message) {
  if (!link) return;
  try { link.send(JSON.stringify(message)); } catch { /* a dead link reports itself by closing */ }
}
function parse(text) {
  if (typeof text !== 'string' || text.length > MAX_LENGTH) return null;
  try {
    const m = JSON.parse(text);
    return isObject(m) && typeof m.t === 'string' ? m : null;
  } catch { return null; }
}

// Build a new action from known fields only; null if anything is out of shape.
function cleanAction(a) {
  if (!isObject(a) || !ACTIONS.includes(a.t)) return null;
  const out = { t: a.t };
  const last = CARDS.length - 1;
  const ranges = { card: [0, last], target: [0, 4], take: [0, last], give: [0, last] };
  for (const [name, [lo, hi]] of Object.entries(ranges)) {
    if (a[name] === undefined) continue;
    if (a[name] !== null && !int(a[name], lo, hi)) return null;
    out[name] = a[name];
  }
  for (const name of ['as', 'set']) {
    if (a[name] === undefined) continue;
    if (a[name] !== null && !SETS.includes(a[name])) return null;
    out[name] = a[name];
  }
  if (a.cards !== undefined) {
    if (!Array.isArray(a.cards) || a.cards.length > CARDS.length || !a.cards.every(v => int(v, 0, last))) return null;
    out.cards = a.cards.slice();
  }
  if (a.double !== undefined) {
    if (!Array.isArray(a.double) || a.double.length > 2 || !a.double.every(v => int(v, 0, last))) return null;
    out.double = a.double.slice();
  }
  return out;
}

function sessionFor(you, ops) {
  const subs = new Set();
  const session = {
    online: true,
    you,
    view: ops.view,
    act: ops.act,
    on(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    leave: ops.leave,
    handover: null,
    ready() {},
    debug: null
  };
  return { session, emit(e) { for (const fn of [...subs]) safely(fn, e); } };
}

// ---------- host ----------
function hostRoom({ connect, clock = realClock, storage }, data, resume) {
  const disk = store(storage), events = emitter();
  const { key, token } = data;
  let code = data.code, game = data.game || 0, playing = !!data.playing;
  let gameSeats = data.gameSeats || []; // game seat -> lobby seat
  const seats = data.seats.map(s => ({ ...s, link: null, timer: null, away: false }));
  let table = null, current = null, offs = [], gone = false, transport = null;
  const links = new Set();

  const online = s => s.kind === 'host' || s.kind === 'bot' || (s.kind === 'guest' && !!s.link);
  const gameSeat = i => gameSeats.indexOf(i);

  function lobbyFor(you) {
    return {
      code, playing, you,
      seats: seats.map(s => ({ name: s.name, kind: s.kind, level: s.level, online: online(s) }))
    };
  }
  function save() {
    if (gone) return;
    disk.save({
      role: 'host', code, token, key, game, playing, gameSeats,
      seats: seats.map(({ kind, name, level, key: k, wasGuest }) => ({ kind, name, level, key: k, wasGuest: !!wasGuest })),
      snapshot: table ? table.snapshot() : null
    });
  }
  function broadcastLobby() {
    save();
    seats.forEach((s, i) => { if (s.link) send(s.link.link, { t: 'lobby', lobby: lobbyFor(i) }); });
    events.emit('lobby', lobbyFor(0));
  }
  function sendView(i, view, list) {
    const s = seats[i];
    if (s && s.link) send(s.link.link, { t: 'view', game, view, events: list });
  }
  // setAuto does not fire subscribers, so push the new views ourselves.
  function refresh() {
    if (!table) return;
    gameSeats.forEach((i, g) => {
      if (i === 0) current.emit({ type: 'update', view: table.view(g), events: [] });
      else sendView(i, table.view(g), []);
    });
  }

  // ----- the game -----
  function attach(next) {
    table = next;
    const mine = gameSeat(0);
    current = sessionFor(mine, {
      view: () => next.view(mine),
      act(action) {
        if (gone || table !== next) return;
        const r = next.act(mine, action, next.view(mine).seq);
        if (!r.ok && current) current.emit({ type: 'refused', error: r.error, view: next.view(mine) });
      },
      leave: () => room.leave()
    });
    const holder = current;
    offs = gameSeats.map((i, g) => next.subscribe(g, (view, events) => {
      const list = eventsFor(events, g); // never let another seat's drawn cards leave the host
      if (i === 0) {
        save(); // every accepted action reaches this subscriber
        holder.emit({ type: 'update', view, events: list });
      } else sendView(i, view, list);
    }));
    gameSeats.forEach((i, g) => {
      const s = seats[i];
      if (s.kind === 'bot' && s.wasGuest) next.setAuto(g, true);
      else if (s.kind === 'guest') {
        next.setAuto(g, s.away);
        if (!s.link && !s.away) hold(i);
      }
    });
  }
  function detach() {
    offs.forEach(off => off());
    offs = [];
    if (table) table.destroy();
    table = null;
    current = null;
  }
  function deal() {
    detach();
    gameSeats = seats.map((s, i) => i).filter(i => ['host', 'guest', 'bot'].includes(seats[i].kind));
    const list = gameSeats.map(i => {
      const s = seats[i];
      s.wasGuest = false;
      return { name: s.name, kind: s.kind === 'bot' ? 'bot' : 'human', level: s.kind === 'bot' ? s.level : null };
    });
    game++;
    playing = true;
    attach(createTable({ seats: list, seed: newSeed(), limits: { ...LIMITS }, clock }));
    broadcastLobby();
    gameSeats.forEach((i, g) => { if (i !== 0) sendView(i, table.view(g), []); });
    events.emit('start', current.session);
  }

  // ----- guests -----
  function unhold(s) {
    if (s.timer !== null) clock.clearTimeout(s.timer);
    s.timer = null;
  }
  function hold(i) {
    const s = seats[i];
    unhold(s);
    s.timer = clock.setTimeout(() => {
      s.timer = null;
      if (gone || s.link || s.kind !== 'guest') return;
      s.away = true;
      const g = gameSeat(i);
      if (table && g >= 0) { table.setAuto(g, true); refresh(); }
    }, GRACE);
  }
  function vacate(i, kind, level) {
    const s = seats[i];
    unhold(s);
    seats[i] = {
      kind, name: kind === 'bot' ? BOTS[i - 1] : '', level: kind === 'bot' ? level : null,
      key: null, link: null, timer: null, away: false
    };
  }
  function closeLater(entry) {
    entry.dead = true;
    clock.setTimeout(() => entry.link.close(), LINGER);
  }
  function lost(entry) {
    links.delete(entry);
    entry.dead = true;
    const i = seats.findIndex(s => s.link === entry);
    if (i < 0 || gone) return;
    seats[i].link = null;
    hold(i);
    broadcastLobby();
  }
  function leftForGood(i) {
    const s = seats[i];
    if (!playing || gameSeat(i) < 0) { vacate(i, playing ? 'closed' : 'open'); broadcastLobby(); return; }
    unhold(s);
    Object.assign(s, { kind: 'bot', level: 'normal', key: null, link: null, away: false, wasGuest: true });
    table.setAuto(gameSeat(i), true);
    broadcastLobby();
    refresh();
  }

  function hello(entry, m) {
    const refuse = t => { send(entry.link, { t }); closeLater(entry); };
    if (m.proto !== PROTO) return refuse('old');
    if (typeof m.key !== 'string' || !KEY.test(m.key)) return bad(entry);
    let i = seats.findIndex(s => s.kind === 'guest' && s.key === m.key);
    const held = seats.findIndex(s => s.link === entry);
    if (held >= 0 && held !== i) return bad(entry); // one link holds one seat
    if (i < 0) {
      if (playing) return refuse('started');
      i = seats.findIndex(s => s.kind === 'open');
      if (i < 0 || m.key === key) return refuse('full');
      seats[i] = { kind: 'guest', name: cleanName(m.name, 'Guest ' + i), level: null, key: m.key, link: null, timer: null, away: false };
    }
    const s = seats[i], old = s.link;
    s.link = entry;
    unhold(s);
    if (old && old !== entry) { old.dead = true; old.link.close(); }
    const g = gameSeat(i);
    const returning = s.away;
    s.away = false;
    if (table && g >= 0) table.setAuto(g, false);
    broadcastLobby();
    if (table && g >= 0) {
      if (returning) refresh();
      else sendView(i, table.view(g), []);
    }
  }
  function bad(entry) {
    if (++entry.bad < MAX_BAD) return;
    entry.link.close();
    lost(entry);
  }
  function receive(entry, text) {
    if (gone || entry.dead) return;
    const m = parse(text);
    if (!m) return bad(entry);
    if (m.t === 'ping') return send(entry.link, { t: 'pong' });
    if (m.t === 'pong') return;
    if (m.t === 'hello') return hello(entry, m);
    const i = seats.findIndex(s => s.link === entry); // never a seat named in the message
    if (i < 0) return bad(entry);
    if (m.t === 'bye') {
      entry.dead = true;
      seats[i].link = null;
      leftForGood(i);
      entry.link.close();
      return;
    }
    if (m.t !== 'act') return bad(entry);
    const action = cleanAction(m.action);
    if (!action || !int(m.game, 1, Number.MAX_SAFE_INTEGER) || !int(m.seq, 0, Number.MAX_SAFE_INTEGER)) return bad(entry);
    const g = gameSeat(i);
    if (!table || g < 0) return bad(entry);
    const r = m.game === game ? table.act(g, action, m.seq) : { ok: false, error: 'That game is over.' };
    if (!r.ok) {
      send(entry.link, { t: 'no', error: String(r.error) });
      sendView(i, table.view(g), []);
    }
  }
  function onLink(link) {
    if (gone) return link.close();
    const entry = { link, bad: 0, dead: false };
    links.add(entry);
    link.onText(text => receive(entry, text));
    link.onClose(() => lost(entry));
  }

  const room = {
    host: true,
    lobby: () => lobbyFor(0),
    on: events.on,
    setSeat(i, { kind, level } = {}) {
      if (gone || playing || !int(i, 1, 4) || !['open', 'bot', 'closed'].includes(kind)) return;
      const entry = seats[i].link;
      vacate(i, kind, LEVELS.includes(level) ? level : 'normal');
      if (entry) { send(entry.link, { t: 'full' }); closeLater(entry); }
      broadcastLobby();
    },
    start() {
      if (gone || playing) return;
      if (seats.filter(s => ['host', 'guest', 'bot'].includes(s.kind)).length < 2) return;
      seats.forEach((s, i) => { if (s.kind === 'open') vacate(i, 'closed'); });
      deal();
    },
    rematch() {
      if (gone || !table || table.view(gameSeat(0)).winner === null) return;
      deal();
    },
    session: () => current && current.session,
    retry() { if (!gone) transport.retry(); },
    leave() {
      if (gone) return;
      gone = true;
      for (const entry of links) { if (!entry.dead) send(entry.link, { t: 'bye' }); }
      seats.forEach(unhold);
      detach();
      events.forget('start');
      disk.clear();
      transport.stop(LINGER);
    }
  };

  if (playing) {
    // throws if the snapshot is bad; resumeRoom turns that into null
    attach(createTable({ saved: data.snapshot, limits: { ...LIMITS }, clock }));
    events.emit('start', current.session);
  } else {
    seats.forEach((s, i) => { if (s.kind === 'guest') hold(i); });
  }
  save();
  transport = connect({
    role: 'host', code, token, resume,
    onCode(next) {
      if (gone) return;
      code = next;
      broadcastLobby();
    },
    onLink,
    onStatus(status) { if (!gone) events.emit('status', status); }
  });
  return room;
}

// ---------- guest ----------
function cleanLobby(l) {
  if (!isObject(l) || !cleanCode(l.code) || !int(l.you, 0, 4) || !Array.isArray(l.seats) || l.seats.length !== 5) return null;
  if (!l.seats.every(s => isObject(s) && KINDS.includes(s.kind))) return null;
  return {
    code: cleanCode(l.code), playing: !!l.playing, you: l.you,
    seats: l.seats.map(s => ({
      name: cleanName(s.name, ''), kind: s.kind,
      level: LEVELS.includes(s.level) ? s.level : null, online: !!s.online
    }))
  };
}
function goodView(v) {
  return isObject(v) && v.v === 4 && int(v.you, 0, 4) && Number.isInteger(v.seq) &&
    Array.isArray(v.hand) && Array.isArray(v.seats);
}

function guestRoom({ connect, clock = realClock, storage }, data, resume) {
  const disk = store(storage), events = emitter();
  const { code, key, name } = data;
  let lobby = { code, playing: false, you: null, seats: [] };
  let link = null, game = 0, view = null, current = null, gone = false, bad = 0, transport = null;

  function end(reason) {
    gone = true;
    link = null;
    disk.clear();
    transport.stop(LINGER);
    events.emit('closed', reason);
  }
  function newSession() {
    current = sessionFor(view.you, {
      view: () => view,
      act(action) {
        if (gone) return;
        if (!link) { current.emit({ type: 'refused', error: 'Not connected to the host yet.', view }); return; }
        send(link, { t: 'act', game, seq: view.seq, action });
      },
      leave: () => room.leave()
    });
    events.emit('start', current.session);
  }
  function receive(from, text) {
    if (gone || from !== link) return;
    const m = parse(text);
    if (m) {
      if (m.t === 'ping') return send(link, { t: 'pong' });
      if (m.t === 'pong') return;
      if (Object.hasOwn(CLOSED, m.t)) return end(CLOSED[m.t]);
      if (m.t === 'lobby') {
        const next = cleanLobby(m.lobby);
        if (next) { lobby = next; events.emit('lobby', lobby); return; }
      }
      if (m.t === 'view' && int(m.game, 1, Number.MAX_SAFE_INTEGER) && goodView(m.view) && Array.isArray(m.events)) {
        const fresh = m.game !== game;
        game = m.game;
        view = m.view;
        if (fresh) newSession();
        else current.emit({ type: 'update', view, events: m.events });
        return;
      }
      if (m.t === 'no') {
        if (current) current.emit({ type: 'refused', error: String(m.error), view });
        return;
      }
    }
    if (++bad >= MAX_BAD) { const old = link; link = null; bad = 0; old.close(); }
  }

  const room = {
    host: false,
    lobby: () => lobby,
    on: events.on,
    setSeat() {},
    start() {},
    rematch() {},
    session: () => current && current.session,
    retry() { if (!gone) transport.retry(); },
    leave() {
      if (gone) return;
      gone = true;
      send(link, { t: 'bye' });
      link = null;
      events.forget('start');
      disk.clear();
      transport.stop(LINGER);
    }
  };

  disk.save({ role: 'guest', code, key, name });
  transport = connect({
    role: 'guest', code, resume,
    onLink(next) {
      if (gone) return next.close();
      link = next;
      bad = 0;
      next.onText(text => receive(next, text));
      next.onClose(() => { if (link === next) link = null; });
      send(next, { t: 'hello', proto: PROTO, key, name });
    },
    onStatus(status) { if (!gone) events.emit('status', status); }
  });
  return room;
}

// ---------- entry points (clock and storage are for tests) ----------
export function createRoom({ name, connect, clock, storage }) {
  const seats = [{ kind: 'host', name: cleanName(name, 'Host'), level: null, key: null }];
  for (let i = 1; i <= 4; i++) seats.push({ kind: 'open', name: '', level: null, key: null });
  return hostRoom({ connect, clock, storage }, { code: newCode(), token: hex(16), key: hex(16), seats }, false);
}

export function joinRoom({ code, name, connect, clock, storage }) {
  const clean = cleanCode(code);
  if (!clean) throw new Error('That is not a room code.');
  const old = store(storage).load();
  // the same key reclaims the same seat
  const key = old && old.role === 'guest' && old.code === clean && KEY.test(old.key) ? old.key : hex(16);
  return guestRoom({ connect, clock, storage }, { code: clean, key, name: cleanName(name, 'Guest') }, false);
}

export function resumeRoom({ connect, clock, storage }) {
  const disk = store(storage), d = disk.load();
  if (!d) return null;
  try {
    if (!cleanCode(d.code) || !KEY.test(d.key)) throw new Error('bad save');
    if (d.role === 'guest') return guestRoom({ connect, clock, storage }, d, true);
    if (d.role !== 'host' || !KEY.test(d.token) || !Array.isArray(d.seats) || d.seats.length !== 5 ||
      !d.seats.every(s => isObject(s) && KINDS.includes(s.kind))) throw new Error('bad save');
    return hostRoom({ connect, clock, storage }, d, true);
  } catch {
    disk.clear();
    return null;
  }
}
