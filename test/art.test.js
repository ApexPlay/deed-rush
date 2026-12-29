import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME, SETS, SET, CARDS } from '../js/cards.js';
import { artDefs, cardFace, cardBack, setIcon, icon, avatar, boardArt, logo } from '../js/art.js';

// A small strict XML check: balanced tags, quoted and unrepeated attributes, escaped text.
function wellFormed(source, what) {
  assert.equal(typeof source, 'string', what);
  assert.ok(source.startsWith('<svg') && source.endsWith('</svg>'), `${what}: not one svg`);
  assert.doesNotMatch(source, /undefined|NaN|null|\[object/, what);
  const token = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/y;
  const open = [];
  let pos = 0, roots = 0;
  while (pos < source.length) {
    token.lastIndex = pos;
    const m = token.exec(source);
    assert.ok(m, `${what}: bad markup at ${source.slice(pos, pos + 60)}`);
    pos = token.lastIndex;
    const [, closing, name, attrs, selfClosing, chars] = m;
    if (chars !== undefined) {
      assert.doesNotMatch(chars, /&(?!amp;|lt;|gt;|quot;)/, `${what}: bare ampersand`);
    } else if (closing) {
      assert.equal(open.pop(), name, `${what}: unbalanced </${name}>`);
    } else {
      const names = [...attrs.matchAll(/([\w:-]+)="/g)].map(a => a[1]);
      assert.equal(new Set(names).size, names.length, `${what}: repeated attribute on <${name}>`);
      if (!open.length) roots++;
      if (!selfClosing) open.push(name);
    }
  }
  assert.equal(open.length, 0, `${what}: unclosed tags`);
  assert.equal(roots, 1, `${what}: more than one root`);
}

const ICONS = ['glint', 'play', 'complete', 'boost', 'luxury', 'block', 'flip', 'menu', 'sound', 'mute', 'copy', 'wifi'];

test('every card face, full and compact, is well-formed', () => {
  assert.equal(CARDS.length, 112);
  for (let id = 0; id < 112; id++) {
    for (const compact of [false, true]) {
      const art = cardFace(id, { compact });
      wellFormed(art, `card ${id} compact=${compact}`);
      assert.match(art, /viewBox="0 0 200 280"/);
      assert.notEqual(art, cardBack(), `card ${id} shows the back`);
    }
    if (CARDS[id].type !== 'coin') assert.ok(!cardFace(id, { compact: true }).includes(CARDS[id].name));
  }
});

test('back, set icons, interface icons, dealers and logo', () => {
  wellFormed(cardBack(), 'back');
  for (const set of SETS) {
    wellFormed(setIcon(set), set);
    assert.ok(setIcon(set).includes('<path') || setIcon(set).includes('<rect'), `${set} is empty`);
  }
  for (const name of ICONS) {
    wellFormed(icon(name), name);
    assert.ok(icon(name).includes('<path') || icon(name).includes('<circle'), `${name} is empty`);
  }
  assert.doesNotMatch(icon('box'), /<path/);
  const dealers = [0, 1, 2, 3, 4].map(avatar);
  dealers.forEach((d, n) => wellFormed(d, `avatar ${n}`));
  assert.equal(new Set(dealers).size, 5);
  wellFormed(logo(), 'logo');
  wellFormed(boardArt(), 'home board');
  for (const set of SETS) assert.ok(boardArt().includes(SET[set].name));
  assert.ok(logo().includes(GAME.title));
});

test('every pattern a card refers to is defined', () => {
  const defs = artDefs();
  wellFormed(defs, 'defs');
  const ids = new Set([...defs.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
  const used = [cardBack(), ...CARDS.map(c => cardFace(c.id))].join('');
  for (const [, id] of used.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(id), `missing ${id}`);
});
