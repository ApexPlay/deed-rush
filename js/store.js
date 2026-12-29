// Settings and the solo save. Storage may be blocked, so every access is guarded.
import { GAME } from './cards.js';

const SETTINGS = GAME.id + '-settings';
const SOLO = GAME.id + '-solo-2';
// saves from the 112 card deck cannot be resumed
try { localStorage.removeItem(GAME.id + '-solo'); } catch { /* blocked, or no storage */ }

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, text) => { try { localStorage.setItem(key, text); } catch { /* blocked or full */ } };

const defaults = { name: '', level: 'normal', players: 3, fast: false, debug: false, sound: true, volume: 0.6, ambience: false };

function stored() {
  try {
    const data = JSON.parse(read(SETTINGS)) || {};
    const out = {};
    for (const [k, v] of Object.entries(defaults)) if (typeof data[k] === typeof v) out[k] = data[k];
    return out;
  } catch { return {}; }
}

export const settings = { ...defaults, ...stored() };

export function saveSettings(patch) {
  Object.assign(settings, patch);
  write(SETTINGS, JSON.stringify(settings));
}

export function loadSolo() { return read(SOLO); }
export function saveSolo(text) { write(SOLO, text); }
export function clearSolo() { try { localStorage.removeItem(SOLO); } catch { /* blocked */ } }
