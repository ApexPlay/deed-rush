// Every sound is synthesised here with WebAudio: no files. Silent where there is no audio.

const opts = { sound: true, volume: 0.7, ambience: false };
let ctx = null, master = null, noise = null, murmur = null;

// tone(start, frequency, length, {to, type, gain}) and hiss(start, length, {from, to, gain, q})
const tone = (at, freq, len, o = {}) => ({ kind: 'tone', at, freq, len, ...o });
const hiss = (at, len, o = {}) => ({ kind: 'hiss', at, len, ...o });
const run = (notes, gap, len, o) => notes.map((f, i) => tone(i * gap, f, len, o));

const SOUNDS = {
  draw: [hiss(0, 0.11, { from: 1800, to: 4200, gain: 0.25 })],
  place: [hiss(0, 0.05, { from: 900, to: 500, gain: 0.3 }), tone(0, 190, 0.1, { to: 130, gain: 0.35 })],
  coin: [tone(0, 1320, 0.12, { type: 'triangle' }), tone(0.07, 1980, 0.22, { type: 'triangle' })],
  pinch: [tone(0, 760, 0.16, { to: 320, type: 'triangle' }), hiss(0.05, 0.12, { from: 3000, to: 900, gain: 0.2 })],
  swap: [tone(0, 420, 0.14, { to: 660 }), tone(0.14, 660, 0.14, { to: 420 })],
  haul: [hiss(0, 0.7, { from: 180, to: 320, gain: 0.45, q: 3 }), ...run([110, 98, 110, 98, 82], 0.13, 0.11, { type: 'square', gain: 0.12 })],
  block: [tone(0, 180, 0.3, { to: 45, type: 'square', gain: 0.35 }), tone(0.02, 880, 0.35, { type: 'triangle', gain: 0.25 }),
    tone(0.02, 1318, 0.3, { type: 'square', gain: 0.08 }), hiss(0, 0.09, { from: 4000, to: 800, gain: 0.4 })],
  seize: [tone(0, 130, 0.5, { to: 38, gain: 0.6 }), hiss(0, 0.25, { from: 3500, to: 300, gain: 0.35 }),
    ...run([330, 262, 196], 0.11, 0.3, { type: 'sawtooth', gain: 0.16 }).map(part => ({ ...part, at: part.at + 0.08 }))],
  bill: [...run([523, 392], 0.11, 0.18, { type: 'triangle' }), hiss(0, 0.08, { from: 2500, to: 1500, gain: 0.15 })],
  debt: run([330, 277, 220], 0.13, 0.22, { type: 'sawtooth', gain: 0.14 }),
  complete: [tone(0, 131, 0.55, { gain: 0.3 }), ...run([523, 659, 784, 1047], 0.09, 0.3, { type: 'triangle' }), tone(0.36, 1319, 0.45, { type: 'triangle', gain: 0.2 }), hiss(0.3, 0.3, { from: 5000, to: 8000, gain: 0.08 })],
  broken: [...run([392, 294, 208], 0.08, 0.16, { type: 'square', gain: 0.14 }), hiss(0, 0.18, { from: 2200, to: 400, gain: 0.25 })],
  upgrade: [hiss(0, 0.06, { from: 1200, to: 700, gain: 0.3 }), tone(0, 210, 0.09, { to: 150, gain: 0.3 }),
    ...run([659, 880, 1175], 0.07, 0.2, { type: 'triangle', gain: 0.18 }).map(part => ({ ...part, at: part.at + 0.09 }))],
  turn: run([587, 880], 0.12, 0.24, {}),
  tick: [tone(0, 1500, 0.035, { type: 'square', gain: 0.1 })],
  win: run([523, 659, 784, 659, 784, 1047], 0.12, 0.34, { type: 'triangle' }),
  lose: run([440, 392, 330, 262], 0.18, 0.34, {}),
  tap: [tone(0, 620, 0.05, { gain: 0.2 })],
  error: run([180, 150], 0.1, 0.12, { type: 'square', gain: 0.16 })
};

function noiseBuffer() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A short rise then an exponential fade, so nothing clicks.
function envelope(start, len, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
  gain.connect(master);
  return gain;
}

function voice(part, now) {
  const start = now + part.at;
  const out = envelope(start, part.len, part.gain || 0.3);
  let source;
  if (part.kind === 'tone') {
    source = ctx.createOscillator();
    source.type = part.type || 'sine';
    source.frequency.setValueAtTime(part.freq, start);
    if (part.to) source.frequency.exponentialRampToValueAtTime(part.to, start + part.len);
    source.connect(out);
  } else {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = part.q || 1;
    filter.frequency.setValueAtTime(part.from, start);
    filter.frequency.exponentialRampToValueAtTime(part.to, start + part.len);
    source.connect(filter);
    filter.connect(out);
  }
  source.start(start);
  source.stop(start + part.len + 0.05);
}

// The city murmur: low filtered noise in a few bands, each swelling at its own pace.
function startMurmur() {
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(master);
  const sources = [];
  for (const [freq, level, rate] of [[260, 0.09, 0.13], [520, 0.05, 0.31], [900, 0.025, 0.47]]) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const swell = ctx.createOscillator();
    swell.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = level * 0.6;
    swell.connect(depth);
    depth.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start(0, Math.random() * 1.5);
    swell.start();
    sources.push(source, swell);
  }
  return () => { sources.forEach(s => s.stop()); out.disconnect(); };
}

function sync() {
  if (!ctx) return;
  master.gain.value = opts.volume;
  const want = opts.sound && opts.ambience;
  if (want && !murmur) murmur = startMurmur();
  else if (!want && murmur) { murmur(); murmur = null; }
}

export function unlock() {
  try {
    if (!ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      master = ctx.createGain();
      master.connect(ctx.destination);
      noise = noiseBuffer();
      if (globalThis.document) {
        document.addEventListener('visibilitychange', () => {
          const change = document.visibilityState === 'hidden' ? ctx.suspend() : ctx.resume();
          change.catch(() => {});
        });
      }
      sync();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

export function play(name) {
  if (!ctx || !opts.sound || !opts.volume || ctx.state !== 'running' || !Object.hasOwn(SOUNDS, name)) return;
  const now = ctx.currentTime;
  for (const part of SOUNDS[name]) voice(part, now);
}

export function setAudio({ sound, volume, ambience } = {}) {
  if (typeof sound === 'boolean') opts.sound = sound;
  if (Number.isFinite(volume)) opts.volume = Math.min(1, Math.max(0, volume));
  if (typeof ambience === 'boolean') opts.ambience = ambience;
  sync();
}
