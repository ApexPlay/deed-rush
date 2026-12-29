// Deck data. Card ids are fixed: 0 to 111 in the order built below.

export const GAME = Object.freeze({ title: 'Deed Rush', id: 'deed-rush-v1' });

//            key       district          size  rent by cards held  value  copies  colour
const DISTRICTS = [
  ['maps', 'Compass Court', 2, [1, 3], 1, 3, '#9AA9B2'],
  ['tea', 'Teapot Wharf', 3, [1, 2, 4], 1, 4, '#8DB255'],
  ['spice', 'Saffron Steps', 3, [1, 3, 5], 2, 4, '#DE6B35'],
  ['silk', 'Ribbon Row', 3, [2, 3, 6], 3, 4, '#CF7DBD'],
  ['books', 'Inkwell Lane', 4, [1, 2, 4, 7], 2, 5, '#8067AD'],
  ['lamps', 'Lantern Hill', 3, [2, 4, 7], 3, 4, '#F3C74F'],
  ['clocks', 'Cogwheel Yard', 4, [2, 4, 6, 9], 4, 5, '#35A39B'],
  ['gems', 'Facet Heights', 2, [4, 8], 5, 3, '#B9E3F5'],
];

export const SETS = Object.freeze(DISTRICTS.map(d => d[0]));

export const SET = Object.freeze(Object.fromEntries(DISTRICTS.map(
  ([key, name, size, fees, , , colour]) => [key, Object.freeze({ name, size, fees: Object.freeze(fees), colour })])));

const SPLITS = [['maps', 'tea', 1, 1], ['tea', 'spice', 2, 2], ['silk', 'lamps', 2, 3], ['books', 'clocks', 2, 4], ['lamps', 'gems', 1, 4]];

const COINS = [[1, 8], [2, 6], [3, 5], [4, 3], [5, 2], [8, 1]];

//          key        name                value copies text
const TRICKS = [
  ['pinch', 'Foreclosure', 3, 4, 'Claim one loose deed from a rival.'],
  ['swap', 'Asset Swap', 2, 4, "Trade one of your loose deeds for one of a rival's."],
  ['haul', 'Hostile Takeover', 5, 2, "Take over a rival's complete set."],
  ['block', 'Veto!', 3, 5, 'Not on my watch. Stop an action aimed at you.'],
  ['bill', 'Rent Notice', 1, 8, 'Choose one of your sets and one rival. They pay its rent.'],
  ['billall', 'Citywide Rent', 1, 4, 'Choose one of your sets. Every rival pays its rent.'],
  ['double', 'Double Rent', 1, 3, 'Add to a rent card: the rent is doubled.'],
  ['levy', 'Windfall', 2, 3, 'Each rival pays 1◆ per district they hold, up to 4◆.'],
  ['debt', 'Debt Claim', 3, 3, 'One rival pays 3◆, or 6◆ if they have a complete set.'],
  ['restock', 'Fresh Listings', 1, 3, 'Draw 3 cards.'],
  ['boost', 'Market Boost', 3, 3, 'Fix to your complete set: +2◆ rent.'],
  ['luxury', 'Luxury Upgrade', 4, 2, 'Fix over a Market Boost: +3◆ rent, and it absorbs one Hostile Takeover.'],
];

function build() {
  const out = [];
  const add = (type, key, name, text, value, sets) =>
    out.push(Object.freeze({ id: out.length, type, key, name, text, value, sets: Object.freeze(sets) }));
  for (const [key, name, , , value, copies] of DISTRICTS)
    for (let i = 0; i < copies; i++) add('good', key, name, `A deed in ${name}.`, value, [key]);
  for (const [a, b, copies, value] of SPLITS)
    for (let i = 0; i < copies; i++)
      add('mixed', 'mixed', 'Split Deed', `Counts as ${SET[a].name} or ${SET[b].name}.`, value, [a, b]);
  for (let i = 0; i < 3; i++)
    add('joker', 'joker', 'Open Deed', 'Any district. It cannot be banked or used to pay.', 0, [...SETS]);
  for (const [value, copies] of COINS)
    for (let i = 0; i < copies; i++) add('coin', 'coin', `${value}◆ Coin`, `Bank it: ${value}◆.`, value, []);
  for (const [key, name, value, copies, text] of TRICKS)
    for (let i = 0; i < copies; i++) add('trick', key, name, text, value, []);
  return Object.freeze(out);
}

export const CARDS = build();
export const card = id => CARDS[id];
