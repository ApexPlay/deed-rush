// PeerJS links: connecting, keep-alive, redialling and failure texts.
// It only carries strings; what they mean is up to net.js.
import { GAME } from './cards.js';

const SCRIPT = new URL('./vendor/peerjs-1.5.5.min.js', import.meta.url).href;
const PREFIX = GAME.id + '-';
const PING = 5000, SILENCE = 20000, BROKER = 10000, DIAL = 20000;
const UNREACHABLE = "Can't reach the meeting service. Check your internet connection and try again.";
const NO_ROOM = 'No open room with that code. Check the code, and ask your friend to keep the game open on their screen.';
const BLOCKED = "Your two networks won't connect directly. Some school, work and mobile networks block this. " +
  'Try the same Wi-Fi, or switch one device to mobile data.';
const BROWSER = "This browser can't play online. Try a current Chrome, Edge, Firefox or Safari.";
const REOPENING = 'Reopening your room…';
const WAITING = 'Waiting for the host…';

// PeerJS is only fetched once somebody actually plays online.
let waiting = null;
function load(done) {
  if (globalThis.Peer) return done(true);
  if (waiting) return waiting.push(done);
  waiting = [done];
  const script = document.createElement('script');
  const end = ok => {
    const list = waiting;
    waiting = null;
    if (!ok) script.remove();
    list.forEach(fn => fn(ok));
  };
  script.src = SCRIPT;
  script.onload = () => end(!!globalThis.Peer);
  script.onerror = () => end(false);
  document.head.appendChild(script);
}

function destroy(peer) {
  if (peer) try { peer.destroy(); } catch { /* already gone */ }
}
function onVisible(fn) {
  const listener = () => { if (document.visibilityState === 'visible') fn(); };
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}
function typeOf(text) {
  try { return JSON.parse(text).t; } catch { return null; }
}

// Wraps one PeerJS data connection as the link net.js talks to.
function makeLink(conn, close) {
  let textFn = null, closeFn = null, closed = false;
  return {
    link: {
      send(text) { if (!closed && conn.open) conn.send(text); },
      close,
      onText(fn) { textFn = fn; },
      onClose(fn) { closeFn = fn; }
    },
    text(data) { if (!closed && typeof data === 'string' && textFn) textFn(data); },
    closed() {
      if (closed) return;
      closed = true;
      if (closeFn) closeFn();
    }
  };
}

function host({ code, token, resume, onCode, onLink, onStatus }) {
  let peer = null, gen = 0, opened = false, stopped = false, tries = 0, busySince = 0, timer = 0;
  const links = new Set();
  const status = (phase, text = '', canRetry = false) => onStatus({ phase, text, canRetry });

  function drop(entry) {
    if (!links.delete(entry)) return;
    clearTimeout(entry.timer);
    try { entry.conn.close(); } catch { /* already closed */ }
    if (entry.wrap) entry.wrap.closed();
  }
  function shut() {
    gen++;
    clearTimeout(timer);
    [...links].forEach(drop);
    destroy(peer);
    peer = null;
    opened = false;
  }
  function fail(text, canRetry) {
    shut();
    status('failed', text, canRetry);
  }

  function incoming(conn, my) {
    const entry = { conn, wrap: null, last: Date.now(), timer: 0 };
    links.add(entry);
    entry.timer = setTimeout(() => {
      if (my !== gen || entry.wrap) return;
      drop(entry);
      status('open', BLOCKED);
    }, DIAL);
    conn.on('open', () => {
      if (my !== gen || !links.has(entry)) return;
      clearTimeout(entry.timer);
      entry.last = Date.now();
      entry.wrap = makeLink(conn, () => drop(entry));
      onLink(entry.wrap.link);
      status('open');
    });
    conn.on('data', data => {
      if (my !== gen || !entry.wrap) return;
      entry.last = Date.now();
      entry.wrap.text(data);
    });
    conn.on('close', () => { if (my === gen) drop(entry); });
    conn.on('error', () => { if (my === gen) drop(entry); });
  }

  function open() {
    const my = ++gen;
    load(ok => {
      if (my !== gen || stopped) return;
      if (!ok) return fail(UNREACHABLE, true);
      timer = setTimeout(() => { if (my === gen) fail(UNREACHABLE, true); }, BROKER);
      try { peer = new globalThis.Peer(PREFIX + code, { token }); }
      catch { return fail(BROWSER, false); }
      peer.on('open', () => {
        if (my !== gen) return;
        clearTimeout(timer);
        opened = true;
        resume = true;
        busySince = 0;
        status('open');
      });
      peer.on('connection', conn => { if (my === gen) incoming(conn, my); });
      peer.on('disconnected', () => {
        if (my === gen && opened) setTimeout(() => { if (my === gen) reconnect(); }, 3000);
      });
      peer.on('error', err => {
        if (my !== gen) return;
        const type = err && err.type;
        if (type === 'unavailable-id') {
          if (!resume) {
            if (++tries > 5) return fail(UNREACHABLE, true);
            shut();
            code = Array.from(crypto.getRandomValues(new Uint32Array(6)),
              n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');
            onCode(code);
            return open();
          }
          // the meeting service has not forgotten the old page yet
          busySince = busySince || Date.now();
          if (Date.now() - busySince > 60000) { busySince = 0; return fail(UNREACHABLE, true); }
          shut();
          status('connecting', REOPENING);
          const wait = gen;
          timer = setTimeout(() => { if (wait === gen) open(); }, 3000);
        } else if (type === 'browser-incompatible') fail(BROWSER, false);
        else if (type === 'webrtc' || type === 'negotiation-failed') status(opened ? 'open' : 'connecting', BLOCKED);
        else if (!opened) fail(UNREACHABLE, true);
      });
    });
  }
  function reconnect() {
    if (peer && peer.disconnected && !peer.destroyed) peer.reconnect();
  }

  const unwatch = onVisible(reconnect);
  const beat = setInterval(() => {
    for (const entry of [...links]) if (entry.wrap && Date.now() - entry.last > SILENCE) drop(entry);
  }, PING);
  status('connecting');
  open();

  return {
    retry() {
      if (stopped) return;
      shut();
      tries = 0;
      busySince = 0;
      status('connecting');
      open();
    },
    // the delay lets a last "bye" leave before the connection goes
    stop(delayMs) {
      stopped = true;
      gen++;
      clearTimeout(timer);
      clearInterval(beat);
      unwatch();
      const old = peer;
      setTimeout(() => destroy(old), delayMs || 0);
    }
  };
}

// 'joined' turns a failure into a quiet redial: the seat is being held for us.
function guest({ code, resume, onLink, onStatus }) {
  let peer = null, wrap = null, gen = 0, stopped = false, joined = !!resume;
  let timer = 0, beat = 0, last = 0, redials = 0, offlineSince = 0;
  const status = (phase, text = '', canRetry = false) => onStatus({ phase, text, canRetry });

  function teardown() {
    gen++;
    clearTimeout(timer);
    clearInterval(beat);
    const old = peer, was = wrap;
    peer = null;
    wrap = null;
    destroy(old);
    if (was) was.closed();
  }
  function lost(why) {
    teardown();
    if (stopped) return;
    if (!joined) return status('failed', why || UNREACHABLE, true);
    offlineSince = offlineSince || Date.now();
    const wait = redials < 3 ? 2000 << redials : 15000;
    redials++;
    status('waiting', Date.now() - offlineSince > 60000 ? BLOCKED : WAITING, true);
    const my = gen;
    timer = setTimeout(() => { if (my === gen) dial(); }, wait);
  }

  function dial() {
    teardown();
    const my = gen;
    load(ok => {
      if (my !== gen || stopped) return;
      if (!ok) return lost(UNREACHABLE);
      timer = setTimeout(() => { if (my === gen) lost(UNREACHABLE); }, BROKER);
      try { peer = new globalThis.Peer(); }
      catch { return status('failed', BROWSER); }
      let dialled = false, conn = null;
      peer.on('error', err => {
        if (my !== gen) return;
        const type = err && err.type;
        if (type === 'browser-incompatible') { teardown(); status('failed', BROWSER); }
        else if (type === 'peer-unavailable') lost(NO_ROOM);
        else if (type === 'webrtc' || type === 'negotiation-failed') lost(BLOCKED);
        // an open data connection outlives the meeting service
        else if (!(conn && conn.open)) lost(UNREACHABLE);
      });
      peer.on('open', () => {
        if (my !== gen || dialled) return;
        dialled = true;
        clearTimeout(timer);
        timer = setTimeout(() => { if (my === gen) lost(BLOCKED); }, DIAL);
        conn = peer.connect(PREFIX + code, { reliable: true });
        conn.on('open', () => {
          if (my !== gen) return;
          clearTimeout(timer);
          last = Date.now();
          wrap = makeLink(conn, () => { if (my === gen) lost(''); });
          beat = setInterval(() => {
            if (Date.now() - last > SILENCE) lost('');
            else if (conn.open) conn.send('{"t":"ping"}');
          }, PING);
          status('open');
          onLink(wrap.link);
        });
        conn.on('data', data => {
          if (my !== gen || !wrap) return;
          last = Date.now();
          const type = typeOf(data);
          if (type === 'lobby' || type === 'view') { joined = true; redials = 0; offlineSince = 0; }
          wrap.text(data);
        });
        conn.on('close', () => { if (my === gen) lost(''); });
        conn.on('error', () => { if (my === gen) lost(''); });
      });
    });
  }

  const unwatch = onVisible(() => {
    if (!stopped && joined && !wrap) { redials = 0; dial(); }
  });
  status('connecting');
  dial();

  return {
    retry() {
      if (stopped) return;
      redials = 0;
      status('connecting');
      dial();
    },
    stop(delayMs) {
      stopped = true;
      gen++;
      clearTimeout(timer);
      clearInterval(beat);
      unwatch();
      const old = peer;
      setTimeout(() => destroy(old), delayMs || 0);
    }
  };
}

// Status callbacks can arrive during this call, so net.js must not rely on the returned
// object inside them.
export function connect(opts) {
  return opts.role === 'host' ? host(opts) : guest(opts);
}
