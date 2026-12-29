// Deck data. Card ids are fixed: 0 to 122 in the order built below.

export const GAME = Object.freeze({ title: 'Deed Rush', id: 'deed-rush-v1' });

//            key       district          size  rent by cards held  value  copies  colour
const DISTRICTS = [
  ['maps', 'San Diego', 2, [1, 3], 1, 3, '#9AA9B2'],
  ['tea', 'Seattle', 3, [1, 2, 4], 1, 4, '#8DB255'],
  ['spice', 'New Orleans', 3, [1, 3, 5], 2, 4, '#DE6B35'],
  ['silk', 'Los Angeles', 3, [2, 3, 6], 3, 4, '#CF7DBD'],
  ['books', 'Boston', 4, [1, 2, 4, 7], 2, 5, '#8067AD'],
  ['lamps', 'Philadelphia', 3, [2, 4, 7], 3, 4, '#F3C74F'],
  ['clocks', 'Chicago', 4, [2, 4, 6, 9], 4, 5, '#35A39B'],
  ['gems', 'New York', 2, [4, 8], 5, 3, '#B9E3F5'],
  ['planes', 'Airports', 4, [1, 3, 5, 8], 3, 5, '#5B8DEF'],
  ['power', 'Utilities', 2, [2, 5], 2, 3, '#9C6B45'],
];

export const SETS = Object.freeze(DISTRICTS.map(d => d[0]));

// Sets that take no upgrades, and the names that are too long for a phone tile.
const PLAIN = ['planes', 'power'];
const SHORT = { lamps: 'Philly', spice: 'N. Orleans', silk: 'L.A.' };

export const SET = Object.freeze(Object.fromEntries(DISTRICTS.map(
  ([key, name, size, fees, , , colour]) => [key, Object.freeze({
    name, size, fees: Object.freeze(fees), colour, short: SHORT[key] ?? name, ...(PLAIN.includes(key) && { plain: true }),
  })])));

// One place name per deed, in id order. Labels only.
export const PLACES = Object.freeze({
  maps: ['Harbor Drive', 'Garnet Avenue', 'Prospect Street'],
  tea: ['Pike Street', 'Pine Street', 'Alki Avenue', 'Rainier Avenue'],
  spice: ['Bourbon Street', 'Royal Street', 'Canal Street', 'Frenchmen Street'],
  silk: ['Sunset Boulevard', 'Hollywood Boulevard', 'Wilshire Boulevard', 'Mulholland Drive'],
  books: ['Beacon Street', 'Newbury Street', 'Boylston Street', 'Tremont Street', 'Hanover Street'],
  lamps: ['Broad Street', 'South Street', 'Walnut Street', "Elfreth's Alley"],
  clocks: ['Michigan Avenue', 'Wacker Drive', 'Lake Shore Drive', 'Halsted Street', 'Rush Street'],
  gems: ['Broadway', 'Wall Street', 'Fifth Avenue'],
  planes: ["O'Hare", 'LaGuardia', 'Logan', 'Sea-Tac', 'LAX'],
  power: ['Electric Grid', 'City Water', 'Natural Gas'],
});

const SPLITS = [['maps', 'tea', 1, 1], ['tea', 'spice', 2, 2], ['silk', 'lamps', 2, 3], ['books', 'clocks', 2, 4], ['lamps', 'gems', 1, 4],
  ['clocks', 'planes', 1, 4], ['maps', 'power', 1, 2], ['planes', 'power', 1, 2]];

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
  ['levy', 'Windfall', 2, 3, 'Each rival pays 1◆ per set they hold, up to 4◆.'],
  ['debt', 'Debt Claim', 3, 3, 'One rival pays 3◆, or 6◆ if they have a complete set.'],
  ['restock', 'Fresh Listings', 1, 3, 'Draw 3 cards.'],
  ['boost', 'Market Boost', 3, 3, 'Fix to your complete city set: +2◆ rent.'],
  ['luxury', 'Luxury Upgrade', 4, 2, 'Fix over a Market Boost: +3◆ rent, and it absorbs one Hostile Takeover.'],
];

function build() {
  const out = [];
  const add = (type, key, name, text, value, sets, street = '') =>
    out.push(Object.freeze({
      id: out.length, type, key, name, street, full: street ? `${name}, ${street}` : name,
      text, value, sets: Object.freeze(sets),
    }));
  for (const [key, name, , , value, copies] of DISTRICTS)
    for (let i = 0; i < copies; i++)
      add('good', key, name, SET[key].plain ? `Part of the ${name} set.` : `A deed in ${name}.`, value, [key], PLACES[key][i]);
  for (const [a, b, copies, value] of SPLITS)
    for (let i = 0; i < copies; i++)
      add('mixed', 'mixed', 'Split Deed', `Counts as ${SET[a].name} or ${SET[b].name}.`, value, [a, b]);
  for (let i = 0; i < 3; i++)
    add('joker', 'joker', 'Open Deed', 'Any set. It cannot be banked or used to pay.', 0, [...SETS]);
  for (const [value, copies] of COINS)
    for (let i = 0; i < copies; i++) add('coin', 'coin', `${value}◆ Coin`, `Bank it: ${value}◆.`, value, []);
  for (const [key, name, value, copies, text] of TRICKS)
    for (let i = 0; i < copies; i++) add('trick', key, name, text, value, []);
  return Object.freeze(out);
}

export const CARDS = build();
export const card = id => CARDS[id];
