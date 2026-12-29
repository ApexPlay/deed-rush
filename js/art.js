// Original inline SVG for the night city: cards, set icons, patterns, dealers and the logo.
// Every function returns a string. Patterns live in artDefs(), which the page inserts once.
import { GAME, SETS, SET, CARDS, PLACES } from './cards.js';

const INK = '#2B1D14', INK_SOFT = '#6B5442', PAPER = '#FFFBF0', PALE = '#FFF4DC';
const NIGHT = '#2E1A10', CLOTH = '#1B3E54', GO = '#F28C38', GLINT = '#E9B949', LAMP = '#FBE8AE';
const HEAD = "'Trebuchet MS','Gill Sans',sans-serif";
const BODY = 'system-ui,sans-serif';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (box, body, attrs = 'aria-hidden="true"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" ${attrs} focusable="false">${body}</svg>`;
const stroke = (w = 3, colour = INK) =>
  `stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const shape = (d, fill, w = 3, colour = INK) => `<path d="${d}" fill="${fill}" ${stroke(w, colour)}/>`;
const line = (d, w = 3, colour = INK) => shape(d, 'none', w, colour);
const circle = (x, y, r, fill, w = 3, colour = INK) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${stroke(w, colour)}/>`;
const rect = (x, y, w, h, r, fill, sw = 3, colour = INK) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${stroke(sw, colour)}/>`;
const text = (x, y, value, size, { fill = INK, font = HEAD, weight = 700, anchor = 'middle', extra = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" ` +
  `fill="${fill}" text-anchor="${anchor}" style="font-variant-numeric:tabular-nums"${extra}>${esc(value)}</text>`;
const at = (x, y, scale, body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;

// ---------- city emblems, drawn on a 48 x 48 grid ----------
const c = set => SET[set].colour;
const GOODS = {
  maps: () => // San Diego: a sailboat in the bay
    shape('M23 4V31H7C13 23 19 14 23 4Z', PAPER) +
    shape('M27 11C33 17 38 24 40 31H27Z', c('maps')) +
    shape('M5 34H43L37 42H11Z', c('maps')) +
    line('M4 45c5-3 9-3 13 0s9 3 14 0 8-3 13 0', 2.5),
  tea: () => // Seattle: a snowy mountain behind a fir
    shape('M3 40 22 9 45 40Z', c('tea')) +
    shape('M22 9 15 20 20 18 23 22 26 18 31 21Z', PAPER, 2) +
    shape('M37 16 30 28H34L28 38H46L40 28H44Z', c('tea'), 2.5) +
    line('M37 38v6M4 44H44', 3),
  spice: () => // New Orleans: a fleur-de-lis
    shape('M24 3C31 11 31 20 27 31H21C17 20 17 11 24 3Z', c('spice')) +
    shape('M20 30C18 20 6 16 5 26 4 33 12 36 14 30 10 30 10 25 14 25 18 25 19 28 20 33Z', c('spice'), 2.5) +
    shape('M28 30C30 20 42 16 43 26 44 33 36 36 34 30 38 30 38 25 34 25 30 25 29 28 28 33Z', c('spice'), 2.5) +
    shape('M14 31H34V36H14Z', PAPER, 2.5) +
    shape('M20 36H28L24 45Z', c('spice'), 2.5),
  silk: () => // Los Angeles: a palm against the sunset
    circle(34, 29, 10, c('silk')) +
    shape('M14 43C18 34 19 25 18 17H23C24 27 23 35 20 43Z', PAPER, 2.5) +
    shape('M20 16C14 9 7 10 4 17 10 15 15 16 20 16ZM20 16C18 7 24 3 31 5 26 8 23 11 20 16ZM20 16C27 10 35 12 37 19 31 17 26 16 20 16ZM20 16C12 17 9 22 10 28 13 22 16 19 20 16Z', c('silk'), 2.5) +
    line('M5 43H43', 3),
  books: () => // Boston: a lighthouse
    shape('M17 18H31L35 42H13Z', PAPER) +
    shape('M16 25H32L33 32H15Z', c('books'), 2) +
    rect(19, 10, 10, 8, 1, GLINT, 2.5) +
    shape('M16 10 24 3 32 10Z', c('books'), 2.5) +
    line('M14 18H34M6 43H42', 3) + line('M14 13 5 10M34 13l9-3', 2.5),
  lamps: () => // Philadelphia: the Liberty Bell
    rect(9, 4, 30, 7, 2, INK_SOFT, 2.5) +
    shape('M19 11H29C36 14 34 30 41 36H7C14 30 12 14 19 11Z', c('lamps')) +
    rect(6, 36, 36, 5, 2, c('lamps'), 2.5) +
    line('M28 39 24 31 28 27 25 21', 2.5) + circle(24, 44, 3, INK, 1),
  clocks: () => // Chicago: the lakefront skyline
    rect(5, 24, 11, 19, 1, PAPER, 2.5) +
    rect(16, 12, 14, 31, 1, c('clocks'), 2.5) +
    line('M20 12V4M26 12V7', 2.5) +
    rect(30, 20, 13, 23, 1, c('clocks'), 2.5) +
    line('M20 19h6M20 26h6M20 33h6M34 27h5M34 34h5M9 31h3M9 37h3', 2) +
    line('M3 43H45', 3),
  gems: () => // New York: the harbour torch
    shape('M24 2C32 9 33 14 29 19H19C15 13 20 10 24 2Z', GLINT) +
    shape('M13 19H35L32 26H16Z', c('gems')) +
    shape('M18 26H30L27 45H21Z', c('gems')) +
    line('M19 32H29M20 38H28M10 14 4 11M38 14l6-3', 2.5),
  planes: () => // Airports: a plane climbing over the control tower
    shape('M6 28H20L18 34H8Z', c('planes'), 2.5) +
    rect(10, 29.5, 6, 3, 0.5, GLINT, 1) +
    shape('M10 34H16L17 44H9Z', PAPER, 2.5) +
    line('M13 28V23M4 44H44', 3) +
    shape('M42 6C45 8 43 12 39 14L34 17 35 31 30 33 27 21 20 25 20 30 17 31 16 24 11 20 14 18 19 20 25 16 16 8 20 5 32 11 37 8C39 6 41 5 42 6Z', c('planes'), 2.5),
  power: () => // Utilities: a water tower
    line('M16 30 10 44M32 30 38 44M24 30V44M13 38H35M6 45H42', 3) +
    shape('M11 14H37V28C33 32 15 32 11 28Z', c('power')) +
    shape('M9 14 24 4 39 14Z', c('power'), 2.5) +
    shape('M26 15 19 23H23L21 29 29 20H25Z', PAPER, 1.5)
};
const good = set => GOODS[set]();

// ---------- cloth patterns, one per set ----------
const CLOTHS = {
  maps: [24, line('M-2 7c7-6 14 6 28 0M-2 17c9-5 16 5 28 0', 1.5)],
  tea: [20, shape('M4 14C3 7 9 3 15 3 16 10 11 15 4 14Z', 'none', 1.5) + line('M4 14 12 6', 1)],
  spice: [14, circle(4, 4, 2.2, INK, 0) + circle(11, 11, 2.2, INK, 0)],
  silk: [20, line('M0 6q5-6 10 0t10 0M0 16q5-6 10 0t10 0', 2)],
  books: [16, `<rect x="2" y="0" width="3" height="16" fill="${INK}"/><rect x="10" y="0" width="1.5" height="16" fill="${INK}"/>`],
  lamps: [22, circle(11, 11, 4, PAPER, 1.5) + circle(11, 11, 9, 'none', 1)],
  clocks: [18, shape('M0 12 4.5 6 9 12 13.5 6 18 12', 'none', 2)],
  gems: [20, line('M10 0 20 10 10 20 0 10ZM0 0l20 20M20 0 0 20', 1)],
  planes: [20, line('M3 9 9 3M13 19 19 13', 2)],
  power: [20, line('M4 16V10Q4 4 10 4H16M2 13H6M13 2V6', 3)]
};
const KNOT =
  line('M0 20C0 9 9 0 20 0S40 9 40 20 31 40 20 40 0 31 0 20Z', 3, '#2F6282') +
  line('M0 0C14 8 26 8 40 0M0 40C14 32 26 32 40 40M0 0C8 14 8 26 0 40M40 0C32 14 32 26 40 40', 3, '#47809F') +
  circle(20, 20, 5, GLINT, 1.5);

export function artDefs() {
  const pattern = (id, size, body) =>
    `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${body}</pattern>`;
  const cloths = SETS.map(set => {
    const [size, body] = CLOTHS[set];
    return pattern(`art-cloth-${set}`, size,
      `<rect width="${size}" height="${size}" fill="${c(set)}"/><g opacity="0.55">${body}</g>`);
  }).join('');
  const pool = `<radialGradient id="art-pool"><stop offset="0" stop-color="${LAMP}"/>` +
    `<stop offset="0.65" stop-color="${LAMP}" stop-opacity="0.7"/><stop offset="1" stop-color="${LAMP}" stop-opacity="0"/></radialGradient>`;
  // zero size rather than display:none, which stops some browsers painting the patterns
  return '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' +
    `<defs>${cloths}${pattern('art-knot', 40, `<rect width="40" height="40" fill="${CLOTH}"/>${KNOT}`)}${pool}</defs></svg>`;
}

// ---------- action card emblems, on a 96 x 96 grid ----------
const card48 = (x, y, fill, turn) =>
  `<g transform="rotate(${turn} ${x + 14} ${y + 20})">${rect(x, y, 28, 40, 4, fill)}</g>`;
const moon = (x, y, r, fill = GLINT) =>
  shape(`M${x} ${y - r}A${r} ${r} 0 1 0 ${x + r} ${y}A${r * 0.75} ${r * 0.75} 0 0 1 ${x} ${y - r}Z`, fill);
const note = (x, y, w, h) =>
  shape(`M${x} ${y}H${x + w}V${y + h}l-${w / 6}-5-${w / 6} 5-${w / 6}-5-${w / 6} 5-${w / 6}-5-${w / 6} 5Z`, PAPER) +
  line(`M${x + 8} ${y + 12}h${w - 16}M${x + 8} ${y + 22}h${w - 16}M${x + 8} ${y + 32}h${w - 28}`, 3);
const EMBLEMS = {
  pinch: () => card48(52, 10, c('silk'), 16) +
    shape('M8 88C12 70 24 60 36 56L58 32C63 27 70 33 65 39L52 54 70 42C76 39 80 46 74 51L58 63 70 58C76 57 78 64 72 68L52 80C42 90 30 94 22 94Z', PAPER),
  swap: () => card48(10, 28, c('tea'), -12) + card48(58, 28, c('spice'), 12) +
    line('M26 16C40 4 60 4 72 18M72 18V6M72 18H60', 5, GLINT) +
    line('M70 80C56 92 36 92 24 78M24 78V90M24 78H36', 5, GLINT),
  haul: () => moon(72, 20, 14) +
    rect(20, 30, 24, 24, 3, c('books')) + rect(46, 40, 22, 14, 3, c('lamps')) +
    shape('M10 54H80L72 70H18Z', GO) + line('M80 54 92 40', 5, PAPER) +
    circle(30, 78, 11, PAPER) + circle(62, 78, 11, PAPER) + circle(30, 78, 3, INK) + circle(62, 78, 3, INK),
  block: () => shape('M34 20C34 6 62 6 62 20', 'none', 5, PAPER) +
    shape('M28 26H68L62 16H34Z', GLINT) +
    shape('M30 26 24 72H72L66 26Z', LAMP) +
    shape('M48 36C58 48 58 62 48 64 38 62 38 48 48 36Z', GO) +
    shape('M18 72H78L72 86H24Z', GLINT) +
    line('M14 36 4 30M14 52H3M82 36l10-6M82 52h11', 4, GLINT),
  bill: () => note(24, 8, 48, 72) + circle(68, 72, 18, GLINT) +
    shape('M68 60 76 72 68 84 60 72Z', PAPER),
  billall: () => `<g transform="rotate(-18 34 50)">${note(10, 14, 40, 60)}</g>` +
    `<g transform="rotate(18 62 50)">${note(46, 14, 40, 60)}</g>` + note(27, 24, 42, 64),
  double: () => circle(48, 48, 40, PAPER, 4) +
    line('M48 14v6M48 76v6M14 48h6M76 48h6', 4) +
    shape('M54 16 26 54H46L40 82 70 40H50Z', GO, 3) +
    text(74, 90, '×2', 24, { fill: PAPER }),
  levy: () => line('M4 14Q48 34 92 14', 3, PALE) +
    [[20, 22, 'lamps'], [48, 30, 'silk'], [76, 22, 'clocks']].map(([x, y, set]) =>
      line(`M${x} ${y}v8`, 3, PALE) + shape(`M${x - 8} ${y + 8}h16C${x + 20} ${y + 16} ${x + 20} ${y + 34} ${x + 8} ${y + 42}h-16C${x - 20} ${y + 34} ${x - 20} ${y + 16} ${x - 8} ${y + 8}Z`, c(set))
    ).join('') +
    shape('M30 72 48 66 66 72 48 92Z', GLINT),
  debt: () => shape('M24 12H72V22C72 36 56 40 54 48 56 56 72 60 72 74V84H24V74C24 60 40 56 42 48 40 40 24 36 24 22Z', PALE) +
    shape('M32 24H64C62 34 50 38 48 44 46 38 34 34 32 24Z', GLINT) +
    shape('M28 84C32 68 44 66 48 58 52 66 64 68 68 84Z', GLINT) +
    rect(18, 4, 60, 10, 3, GO) + rect(18, 82, 60, 10, 3, GO),
  restock: () => card48(20, 8, c('clocks'), -20) + card48(34, 4, PAPER, 0) + card48(48, 8, c('gems'), 20) +
    shape('M12 46H84L76 90H20Z', GLINT) + line('M16 60H80M18 74H78M36 46l3 44M60 46l-3 44', 3),
  // a market stall with a striped awning and one star
  boost: () => rect(18, 40, 60, 44, 3, PAPER) +
    shape('M8 40 18 14H78L88 40Z', GO) +
    line('M34 15 29 39M48 15V39M62 15 67 39', 5, PAPER) +
    line('M8 40q8 12 16 0t16 0t16 0t16 0t16 0', 3, PAPER) +
    shape('M48 54 53 64 64 66 56 73 58 84 48 79 38 84 40 73 32 66 43 64Z', GLINT),
  // a crown over two stacked plinths
  luxury: () => shape('M16 56 10 18 32 36 48 8 64 36 86 18 80 56Z', GLINT) +
    circle(10, 16, 5, GO, 2) + circle(48, 8, 5, GO, 2) + circle(86, 16, 5, GO, 2) +
    rect(16, 56, 64, 14, 3, c('silk')) + rect(8, 72, 80, 16, 3, c('books')) +
    circle(32, 63, 3, PAPER, 1.5) + circle(48, 63, 3, PAPER, 1.5) + circle(64, 63, 3, PAPER, 1.5)
};

// ---------- card parts ----------
const SHORTER = { Street: 'St', Avenue: 'Ave', Boulevard: 'Blvd', Drive: 'Dr' };
const abbreviate = street => street.replace(/\b(Street|Avenue|Boulevard|Drive)$/, word => SHORTER[word]);
// Squeeze a line that would otherwise run past its space (some names are long).
const fit = (value, size, max) =>
  String(value).length * size * 0.55 > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
const label = (y, value, size, small) => text(113, y, value, size,
  small ? { fill: INK_SOFT, font: BODY, weight: 400, extra: fit(value, size, 162) } : { extra: fit(value, size, 162) });
const frame = (fill, edge = INK) => rect(1.5, 1.5, 197, 277, 16, fill, 3, edge);
// A small gold coin, the money mark beside an amount.
const coinMark = (x, y, r) => circle(x, y, r, GLINT, 1.5) + text(x, y + r * 0.53, '$', r * 1.5);
function valueCoin(value, x = 166, y = 34, r = 21) {
  return circle(x, y, r, GLINT) + circle(x, y, r - 4, 'none', 1.5) + text(x, y + r * 0.35, `$${value}`, r * 0.95);
}
// The patterned cloth strip down the left edge, shared between the card's colours.
function strip(sets) {
  const h = 274 / sets.length;
  return sets.map((set, i) =>
    `<rect x="3" y="${3 + i * h}" width="24" height="${h}" fill="url(#art-cloth-${set})"/>`).join('') +
    line('M27 3V277', 3) + line('M23 10V270', 1.5, PAPER).replace('/>', ' stroke-dasharray="5 6"/>') +
    rect(1.5, 1.5, 197, 277, 16, 'none');
}
// Rent numbers as stitched tags: how many cards are held above, the rent below.
function tags(set, y, h) {
  const fees = SET[set].fees, w = Math.min(40, 156 / fees.length - 4), step = w + 4;
  const left = 113 - (step * fees.length - 4) / 2;
  return fees.map((fee, i) => {
    const x = left + i * step, full = i === fees.length - 1;
    return rect(x, y, w, h, 6, full ? c(set) : PAPER, 2) +
      rect(x + 3, y + 3, w - 6, h - 6, 4, full ? PAPER : 'none', 1, INK_SOFT).replace('/>', ' stroke-dasharray="3 3"/>') +
      text(x + w / 2, y + h * 0.42, `${i + 1}×`, 10, { fill: INK_SOFT }) +
      text(x + w / 2 - 7, y + h - 7, fee, 15) + coinMark(x + w / 2 + (fee > 9 ? 10 : 7), y + h - 12, 6.5);
  }).join('');
}
const pool = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#art-pool)"/>`;

const ACCENTS = ['#ffe08a', '#a8e6cf', '#ffc1cc', '#bcd4ff', '#e2c6ff'];

function goodFace(card, compact) {
  const [set] = card.sets;
  const body = frame(PAPER) + strip(card.sets);
  if (compact) return body + pool(113, 160, 86) + at(46, 93, 2.8, good(set)) + valueCoin(card.value, 156, 44, 32);
  return body + pool(113, 112, 84) + at(56, 52, 2.4, good(set)) + valueCoin(card.value) +
    label(190, card.name, 24) +
    rect(24, 198, 178, 21, 10, ACCENTS[PLACES[set].indexOf(card.street)] ?? PAPER, 0) +
    label(213, abbreviate(card.street), 22) +
    tags(set, 224, 42);
}

function mixedFace(card, compact) {
  const [a, b] = card.sets;
  const body = frame(PAPER) + strip(card.sets);
  const pair = (y, scale) =>
    at(113 - 56 * scale, y, scale, good(a)) + at(113 + 8 * scale, y + 26 * scale, scale, good(b)) +
    line(`M${113 - 24 * scale} ${y + 72 * scale}L${113 + 24 * scale} ${y + 2 * scale}`, 3, INK_SOFT);
  if (compact) return body + pool(113, 164, 86) + pair(108, 1.55) + valueCoin(card.value, 156, 44, 32);
  return body + pool(113, 96, 78) + pair(52, 1.2) + valueCoin(card.value) +
    label(162, card.name, 19) +
    label(177, `${SET[a].name} or ${SET[b].name}`, 13, true) +
    tags(a, 183, 40) + tags(b, 229, 40);
}

function jokerFace(card, compact) {
  const crate = shape('M24 50 48 40 72 50V76L48 88 24 76Z', GLINT) +
    line('M24 50 48 60 72 50M48 60V88', 3) +
    line('M38 22C38 8 60 8 59 21 58 29 48 28 48 36', 6) + circle(48, 46, 2.5, INK, 2);
  const ring = SETS.map((set, i) => {
    const turn = (i / SETS.length) * Math.PI * 2 - Math.PI / 2;
    const x = 113 + Math.cos(turn) * 64, y = 120 + Math.sin(turn) * 64;
    return at(Math.round(x - 14), Math.round(y - 14), 0.6, good(set));
  }).join('');
  const body = frame(PAPER) + strip(SETS);
  if (compact) return body + pool(113, 150, 86) + at(41, 66, 1.5, crate);
  return body + pool(113, 120, 80) + ring + at(77, 80, 0.75, crate) +
    label(228, card.name, 20) +
    label(248, 'Any set', 14, true) +
    label(265, 'No money value', 12, true);
}

// One large punched coin.
function coinFace(card, compact) {
  const y = compact ? 140 : 128;
  const notches = Array.from({ length: 16 }, (_, i) => {
    const turn = (i / 16) * Math.PI * 2;
    return circle(+(100 + Math.cos(turn) * 66).toFixed(1), +(y + Math.sin(turn) * 66).toFixed(1), 4, PAPER, 2);
  }).join('');
  return frame(CLOTH, PALE) + rect(12, 12, 176, 256, 10, 'none', 2, PALE).replace('/>', ' stroke-dasharray="6 6"/>') +
    circle(100, y, 78, GLINT, 4) + notches + circle(100, y, 50, LAMP) +
    circle(100, y - 35, 8, CLOTH) +
    text(100, y + 22, `$${card.value}`, 52) +
    (compact ? '' : text(100, 248, card.name, 22, { fill: PALE }));
}

const spoken = value => value.replace(/(\d+)◆/g, (_, n) => `${n} ${n === '1' ? 'coin' : 'coins'}`);
function wrap(value, width) {
  const lines = [];
  for (const word of String(value).split(/\s+/)) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + word.length < width) lines[last] += ' ' + word;
    else lines.push(word);
  }
  return lines;
}

// Plum face with a torn poster.
const DUSK = '#3A2C52';
const POSTER = 'M22 56 40 50 58 57 80 49 103 56 128 48 150 55 178 50 174 76 180 98 174 124 181 150 175 170 154 165 132 173 108 166 84 174 60 166 40 172 20 167 25 142 19 118 26 92Z';
const RENT = { bill: '1 RIVAL PAYS', billall: 'ALL RIVALS PAY' };
const rentBand = words => SETS.map((set, i) => rect(20 + i * (160 / SETS.length), 160, 160 / SETS.length + 0.5, 26, 0, c(set), 0)).join('') +
  rect(36, 163, 128, 20, 10, PAPER, 2) + text(100, 178, words, 13);

function trickFace(card, compact) {
  const emblem = EMBLEMS[card.key]();
  const poster = shape(POSTER, CLOTH, 3, PALE);
  if (compact) {
    return frame(DUSK, GLINT) + `<g transform="translate(0 40)">${poster}</g>` + at(40, 92, 1.25, emblem) +
      valueCoin(card.value, 156, 44, 32);
  }
  return frame(DUSK, GLINT) + poster + at(52, 63, 1, emblem) +
    text(14, 36, card.name, 20, { fill: PAPER, anchor: 'start', extra: card.name.length > 11 ? ' textLength="126" lengthAdjust="spacingAndGlyphs"' : '' }) +
    valueCoin(card.value, 170, 30, 19) + (RENT[card.key] ? rentBand(RENT[card.key]) : '') +
    wrap(spoken(card.text), 22).map((row, i) => text(100, 201 + i * 19, row, 16, { fill: PALE, font: BODY, weight: 400 })).join('');
}

const FACES = { good: goodFace, mixed: mixedFace, joker: jokerFace, coin: coinFace, trick: trickFace };

export function cardFace(id, { compact = false } = {}) {
  const card = CARDS[id];
  if (!card) return cardBack();
  return svg('0 0 200 280', FACES[card.type](card, compact));
}

export function cardBack() {
  return svg('0 0 200 280',
    frame(CLOTH) + `<rect x="12" y="12" width="176" height="256" rx="10" fill="url(#art-knot)"/>` +
    rect(12, 12, 176, 256, 10, 'none', 3, PALE) +
    circle(100, 140, 34, GLINT, 4) + text(100, 155, '\u25C6', 44));
}

export function setIcon(set) {
  return svg('0 0 48 48', GOODS[set] ? good(set) : '');
}

// ---------- interface icons, 24 x 24 ----------
const ui = d => line(d, 2, 'currentColor');
const ICONS = {
  glint: () => shape('M12 2 20 12 12 22 4 12Z', GLINT, 2) + line('M8.5 11.5 12 7', 1.5, PAPER),
  play: () => shape('M7 4 20 12 7 20Z', 'currentColor', 2, 'currentColor'),
  complete: () => circle(12, 12, 10, '#2C7A5B', 2) + line('M7 12.5 10.5 16 17 8.5', 3, '#FFFFFF'),
  boost: () => ui('M4 10 6 4H18L20 10ZM5 10V21H19V10M12 19V13M9 15.5 12 12.5 15 15.5'),
  luxury: () => ui('M4 18 3 7 8.5 11 12 4 15.5 11 21 7 20 18ZM4 21H20'),
  flip: () => ui('M4 9C7 3 16 3 19 8M19 3V8H14M20 15C17 21 8 21 5 16M5 21V16H10'),
  block: () => ui('M12 2 20 5V12C20 17 16 20 12 22 8 20 4 17 4 12V5ZM8 8l8 8'),
  menu: () => ui('M4 6h16M4 12h16M4 18h16'),
  sound: () => ui('M4 9H8L13 5V19L8 15H4ZM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12'),
  mute: () => ui('M4 9H8L13 5V19L8 15H4ZM16 9l5 6M21 9l-5 6'),
  copy: () => ui('M9 9H20V21H9ZM15 9V3H4V15H9'),
  wifi: () => ui('M3 9c5-5 13-5 18 0M6.5 13c3-3 8-3 11 0M10 17c1-1 3-1 4 0') + circle(12, 20, 1, 'currentColor', 1, 'currentColor')
};

export function icon(name) {
  return svg('0 0 24 24', Object.hasOwn(ICONS, name) ? ICONS[name]() : '');
}

// ---------- dealers ----------
const eyes = (y = 30) => circle(26, y, 1.8, INK, 1) + circle(38, y, 1.8, INK, 1);
const smile = line('M26 39q6 5 12 0', 2);
const DEALERS = [
  // wide straw hat
  { ground: '#35A39B', skin: '#C98F65', coat: '#DE6B35',
    top: shape('M6 24C16 20 48 20 58 24 48 29 16 29 6 24Z', GLINT, 2) + shape('M20 22C21 8 43 8 44 22Z', GLINT, 2) },
  // headscarf
  { ground: '#8067AD', skin: '#8A5A3C', coat: '#35A39B',
    top: shape('M16 32C10 6 54 6 48 32 46 20 40 17 32 17S18 20 16 32Z', '#CF7DBD', 2) + circle(49, 34, 4, '#CF7DBD', 2) },
  // flat cap and spectacles
  { ground: '#DE6B35', skin: '#F0C9A0', coat: '#21434A',
    top: shape('M17 21C18 9 46 9 47 21L56 23 47 25H17Z', '#9AA9B2', 2) +
      circle(26, 30, 5, 'none', 1.5) + circle(38, 30, 5, 'none', 1.5) + line('M31 30h2', 1.5) },
  // topknot
  { ground: '#8DB255', skin: '#E0AC7E', coat: '#8067AD',
    top: circle(32, 9, 6, INK, 2) + shape('M17 29C14 8 50 8 47 29 44 17 20 17 17 29Z', INK, 2) + line('M24 8l16 3', 2, GLINT) },
  // hooded, with a beard
  { ground: '#F3C74F', skin: '#B57B52', coat: '#B3303F',
    top: shape('M13 44C8 2 56 2 51 44L45 40C49 12 15 12 19 40Z', '#B3303F', 2) + shape('M21 36C24 41 28 37 32 38S40 41 43 36C44 54 20 54 21 36Z', PALE, 2) }
];

export function avatar(n) {
  const who = DEALERS[(((Number(n) || 0) % 5) + 5) % 5];
  return svg('0 0 64 64',
    circle(32, 32, 30, who.ground) +
    shape('M12 55C16 43 48 43 52 55 41 65 23 65 12 55Z', who.coat, 2) +
    circle(32, 30, 15, who.skin, 2) + eyes() + smile + who.top);
}

/* The home board: 400 x 400, corners 76, spaces 82.7 x 76 and 76 x 124, colour band on the outer edge. */
const BOARD = '#F3E3BF', FELT = '#24506B';
const CORNER = 76, END = 400 - CORNER, THIRD = (END - CORNER) / 3, HALF = (END - CORNER) / 2;
const across = (i, y, set, side) => [set, +(CORNER + i * THIRD).toFixed(2), y, +THIRD.toFixed(2), CORNER, side];
const down = (i, x, set, side) => [set, x, CORNER + i * HALF, CORNER, HALF, side];
const SPACES = [ // set, x, y, w, h, side of the band
  across(0, 0, 'silk', 'top'), across(1, 0, 'planes', 'top'), across(2, 0, 'spice', 'top'),
  down(0, END, 'tea', 'right'), down(1, END, 'books', 'right'),
  across(2, END, 'lamps', 'bottom'), across(1, END, 'power', 'bottom'), across(0, END, 'gems', 'bottom'),
  down(1, 0, 'clocks', 'left'), down(0, 0, 'maps', 'left'),
];
const BAND = {
  top: (x, y, w) => [x, y, w, 14], bottom: (x, y, w, h) => [x, y + h - 14, w, 14],
  left: (x, y, w, h) => [x, y, 14, h], right: (x, y, w, h) => [x + w - 14, y, 14, h],
};
export function boardArt() {
  const spaces = SPACES.map(([set, x, y, w, h, side]) => {
    const cx = x + w / 2 + (side === 'left' ? 7 : side === 'right' ? -7 : 0);
    const top = y + (h - 55) / 2 + (side === 'top' ? 7 : side === 'bottom' ? -7 : 0);
    return rect(x, y, w, h, 0, BOARD, 2.5) + rect(...BAND[side](x, y, w, h), 0, c(set), 2.5) +
      at(cx - 20.4, top, 0.85, good(set)) + text(cx, top + 52, SET[set].name, 11.5, { extra: fit(SET[set].name, 11.5, 76) });
  }).join('');
  const corner = (x, y, body) => rect(x, y, CORNER, CORNER, 0, PAPER, 2.5) + at(x, y, +(CORNER / 84).toFixed(4), body);
  const coin = circle(42, 42, 25, GLINT, 3) + circle(42, 42, 18, 'none', 2) + text(42, 50, '\u25C6', 24);
  const house = shape('M20 42 42 20 64 42V64H20Z', GO) + rect(36, 48, 12, 16, 1, PAPER, 2.5);
  const key = circle(30, 42, 12, GLINT, 3) + circle(30, 42, 4, PAPER, 2) + shape('M42 38H68V52H62V46H56V50H50V46H42Z', GLINT, 3);
  const deed = rect(26, 16, 32, 50, 4, PAPER, 3) + rect(26, 16, 32, 13, 3, GO, 3) + line('M33 40H51M33 48H51M33 56H45', 2.5);
  return svg('0 0 400 400', rect(CORNER, CORNER, END - CORNER, END - CORNER, 0, FELT, 3) + spaces + corner(0, 0, coin) + corner(END, 0, house) +
    corner(END, END, key) + corner(0, END, deed) + rect(1.5, 1.5, 397, 397, 6, 'none', 3), ' aria-hidden="true"');
}

/* The wordmark: three small deeds over the title. */
export function logo() {
  const deed = (x, y, turn, set) => `<g transform="translate(${x} ${y}) rotate(${turn})">` +
    rect(-13, -18, 26, 36, 3, PAPER, 2.5) + rect(-13, -18, 26, 10, 3, c(set), 2.5) + '</g>';
  return svg('0 0 220 96', deed(88, 26, -14, 'spice') + deed(132, 26, 14, 'clocks') + deed(110, 23, 0, 'lamps') +
    text(110, 84, GAME.title, 38, { fill: PALE, extra: ` stroke="${INK}" stroke-width="6" stroke-linejoin="round" paint-order="stroke" textLength="204" lengthAdjust="spacingAndGlyphs"` }));
}
