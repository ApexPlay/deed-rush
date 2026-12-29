// Start-up, navigation and session wiring.
import { GAME } from './cards.js';
import { eventsFor, whoActs } from './rules.js';
import { createTable } from './table.js';
import { artDefs } from './art.js';
import { unlock, setAudio } from './audio.js';
import { createRoom, joinRoom, resumeRoom, cleanCode } from './net.js';
import { connect } from './peer.js';
import { settings, loadSolo, saveSolo, clearSolo } from './store.js';
import { initScreens, showHome, showFriends, showLobby, setLobbyStatus, closeSheets, toast } from './screens.js';
import { mountBoard } from './board.js';

const app = document.getElementById('app');
const banner = document.getElementById('banner');

let unmount = null;   // mounted table
let current = null;   // its session
let room = null;      // online room
let offs = [];

function clearTable() {
  if (unmount) unmount();
  unmount = null;
  closeSheets();
}

function dropSession() {
  clearTable();
  if (current && !current.online) current.leave();
  current = null;
}

function goHome() {
  dropSession();
  if (room) {
    for (const off of offs) if (typeof off === 'function') off();
    offs = [];
    const old = room;
    room = null;
    old.leave();
  }
  banner.hidden = true;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  showHome();
}

/* ---------- solo and pass-and-play ---------- */

function soloSession(table) {
  const seats = table.view(-1).seats;
  const humans = seats.map((s, i) => (s.kind === 'human' ? i : -1)).filter(i => i >= 0);
  const pass = humans.length > 1;
  let you = pass ? -1 : humans[0];
  let handover = null;
  const subs = new Set();

  const view = () => table.view(pass && handover !== null ? -1 : you);
  const emit = msg => { for (const fn of [...subs]) fn(msg); };
  const save = () => { if (table.view(-1).phase === 'over') clearSolo(); else saveSolo(table.snapshot()); };

  function check() {
    if (!pass) return;
    const v = table.view(-1);
    const w = v.phase === 'over' ? null : whoActs(v);
    if (w === null) handover = null;
    else if (seats[w].kind === 'human') handover = w === you ? null : w;
  }

  const off = table.subscribe(humans[0], (v, events) => {
    save();
    check();
    emit({ type: 'update', view: view(), events: pass ? eventsFor(events, -1) : events });
  });
  check();
  save();

  return {
    online: false,
    get you() { return you; },
    get handover() { return handover; },
    get debug() { return settings.debug ? table.debug : null; },
    view,
    act(action) {
      if (handover !== null) return;
      const res = table.act(you, action, table.view(you).seq);
      if (!res.ok) emit({ type: 'refused', error: res.error, view: view() });
    },
    ready() {
      if (handover === null) return;
      you = handover;
      handover = null;
      emit({ type: 'update', view: view(), events: [] });
    },
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    leave() { off(); subs.clear(); table.destroy(); },
  };
}

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

function openTable(session, extra) {
  clearTable();
  current = session;
  unmount = mountBoard(app, session, extra);
}

function startSolo(opts) {
  let table;
  try {
    table = createTable({ ...opts, pace: settings.fast ? 'fast' : 'normal', limits: null, debug: true });
  } catch (err) {
    console.error(err);
    if (opts.saved) clearSolo();
    toast(opts.saved ? 'The saved game could not be loaded.' : 'The game could not start.');
    showHome();
    return;
  }
  dropSession();
  const session = soloSession(table);
  openTable(session, {
    onExit: goHome,
    onAgain: () => startSolo({ seats: session.view().seats, seed: newSeed() }),
  });
}

/* ---------- online ---------- */

function status({ phase, text, canRetry }) {
  setLobbyStatus(phase === 'open' ? '' : text, canRetry);
  banner.hidden = !unmount || phase === 'open';
  banner.textContent = text || '';
  if (canRetry) {
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = 'Try again';
    b.onclick = () => room && room.retry();
    banner.append(' ', b);
  }
}

function startOnline(session) {
  if (session === current) return;
  banner.hidden = true;
  const mine = room;
  openTable(session, {
    room: mine,
    onExit: goHome,
    onAgain: () => mine.rematch(),
  });
}

function openRoom(next) {
  dropSession();
  room = next;
  offs = [
    next.on('lobby', lobby => { if (!unmount && !lobby.playing) showLobby(next); }),
    next.on('start', startOnline),
    next.on('status', status),
    next.on('closed', reason => { toast(reason); goHome(); }),
  ];
  showLobby(next);
  const session = next.session();
  if (session) startOnline(session);
}

/* ---------- start ---------- */

const nav = {
  home: goHome,
  start: seats => startSolo({ seats, seed: newSeed() }),
  resume: () => startSolo({ saved: loadSolo() }),
  create: name => openRoom(createRoom({ name, connect })),
  join: (code, name) => openRoom(joinRoom({ code, name, connect })),
  audio: () => setAudio({ sound: settings.sound, volume: settings.volume, ambience: settings.ambience }),
  online: () => !!(current && current.online),
};

document.title = GAME.title;
document.body.insertAdjacentHTML('afterbegin', artDefs());
initScreens(app, nav);
nav.audio();
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => unlock(), { capture: true });

const hashCode = () => {
  const m = /^#room=([^&]+)/.exec(location.hash);
  return m ? cleanCode(decodeURIComponent(m[1])) : null;
};

window.addEventListener('hashchange', () => {
  const code = hashCode();
  if (code && !room && !current) showFriends(code);
});

(function boot() {
  const code = hashCode();
  let saved = null;
  try { saved = resumeRoom({ connect }); } catch (err) { console.error(err); }
  if (saved) {
    const theirs = saved.lobby()?.code;
    if (!code || !theirs || theirs === code) { openRoom(saved); return; }
    saved.leave();
  }
  if (code) showFriends(code);
  else showHome();
})();
