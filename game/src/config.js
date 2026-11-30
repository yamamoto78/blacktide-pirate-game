// Blacktide — A Pirate's Fortune: tuning and constants.
// One file, one job: every number the game balances on lives here.

export const CONFIG = {
  // Canvas the game draws in (logical pixels; CSS scales it to the window).
  viewWidth: 1280,
  viewHeight: 800,

  // The charted sea is bigger than the screen: worth exploring in every direction.
  worldWidth: 4200,
  worldHeight: 3200,

  // A voyage lasts six minutes; reach the gold target to become a legend.
  voyageSeconds: 360,
  goldTarget: 600,

  // The player sloop.
  ship: {
    maxHull: 100,
    turnRate: 1.5, // radians per second at full sail
    accel: 26, // px/s^2 while sails are set
    drag: 0.55, // 1/s velocity damping
    maxSpeed: 165, // px/s with the wind behind her
    sailSteps: 4, // 0 = bare poles, 3 = full sail
    broadsideRange: 300, // px, how far a cannonball flies
    broadsideSpread: 0.55, // radians of arc across the broadside
    baseReload: 2.6, // seconds between broadsides at minimum crew
    ballSpeed: 520,
    ballDamage: 16,
    ramDamage: 10,
  },

  // Wind: it shifts and gusts, and sailing is a conversation with it.
  wind: {
    baseStrength: 0.55,
    gustStrength: 0.45,
    shiftRate: 0.02, // radians per second of slow veering
    gustPeriod: 9, // seconds per gust cycle
  },

  // Cargo slows a ship and guns slow her more: every choice costs speed.
  cargo: {
    holdCapacity: 24,
    weightPerUnit: 0.012, // speed lost per unit of cargo, as a fraction
    gunWeight: 0.06, // speed lost per cannon tier, as a fraction
  },

  // The crew trims sails and loads guns: more hands, faster ship.
  crew: {
    start: 8,
    max: 24,
    hireCost: 12, // gold per sailor
    wagePerMinute: 0, // the crew sails for shares, not wages
  },

  // What the ports pay. Each good is cheap somewhere and dear elsewhere.
  goods: [
    { id: 'rum', name: 'Rum', icon: '🍾', base: 9 },
    { id: 'silk', name: 'Silk', icon: '🧵', base: 16 },
    { id: 'spice', name: 'Spice', icon: '🌶️', base: 22 },
    { id: 'timber', name: 'Timber', icon: '🪵', base: 6 },
  ],

  // Enemy hulls that hunt you.
  enemy: {
    maxAlive: 3,
    spawnInterval: 14, // seconds between new sails on the horizon
    frigateHull: 60,
    corsairHull: 38,
    speed: 120,
    fireRange: 280,
    fireCooldown: 3.4,
    ballDamage: 9,
    plunderGold: 45, // gold a sunk ship leaves floating
    plunderCargo: 3, // units of cargo a sunk ship leaves floating
  },

  // Port upgrades, bought with gold at any dock.
  upgrades: {
    cannonTierCost: [0, 60, 120], // tier 0 -> 1 -> 2, gold
    cannonBalls: [3, 4, 6], // balls per broadside per tier
    holdCost: 70, // gold, +12 hold
    holdBonus: 12,
    repairCostPerHull: 1, // gold per hull point repaired
  },

  // Colours of the chart: deep teal sea, parchment, tar black, gold.
  palette: {
    seaDeep: '#0d3b4a',
    seaShallow: '#14606e',
    seaFoam: '#bfe8d8',
    parchment: '#f2e3c0',
    parchmentDark: '#d9c48f',
    ink: '#2b2118',
    gold: '#f2b705',
    blood: '#c0392b',
    smoke: '#8a8f96',
  },
};

// The three ports of the chart. Each buys one good dear and sells one cheap.
export const PORTS = [
  {
    id: 'tortuga',
    name: 'Tortuga',
    x: 620,
    y: 620,
    buys: 'rum',
    sells: 'timber',
    blurb: 'Rum flows like water here; timber is worth its weight in gold.',
  },
  {
    id: 'port-royale',
    name: 'Port Royale',
    x: 3500,
    y: 700,
    buys: 'silk',
    sells: 'rum',
    blurb: 'The governor\'s ladies pay dearly for silk. Rum is cheap as rain.',
  },
  {
    id: 'havana',
    name: 'Havana',
    x: 2050,
    y: 2650,
    buys: 'spice',
    sells: 'silk',
    blurb: 'Spice merchants crowd the docks; silk comes in by the bale.',
  },
];

// Islands that are not ports: good cover, bad groundings.
export const ISLANDS = [
  { x: 1300, y: 1500, r: 190, name: 'Isle of Bones' },
  { x: 2900, y: 1800, r: 150, name: 'Dead Man\'s Cay' },
  { x: 2050, y: 1100, r: 110, name: 'Gull Rock' },
  { x: 900, y: 2400, r: 130, name: 'Widow\'s Reef' },
  { x: 3400, y: 2500, r: 170, name: 'Crocodile Isle' },
];
