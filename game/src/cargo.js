// Blacktide — A Pirate's Fortune: cargo, crew and gold.
// One file, one job: the economy — what the hold carries, what the crew
// costs, and what a port will pay. Trade against speed, or fight for it.

import { CONFIG, PORTS } from './config.js';
import { clamp } from './random.js';

/** A fresh ledger: gold, hold, crew and guns. */
export function createLedger() {
  return {
    gold: 40, // a pirate starts with a purse, not a fortune
    cargo: {}, // good id -> units
    crew: CONFIG.crew.start,
    maxCrew: CONFIG.crew.max,
    cannonTier: 0,
    holdCapacity: CONFIG.cargo.holdCapacity,
    plundered: 0, // gold taken by force
    traded: 0, // gold made by honest trade
    shipsSunk: 0,
  };
}

/** Units of cargo in the hold. */
export function cargoUsed(ledger) {
  return Object.values(ledger.cargo).reduce((sum, n) => sum + n, 0);
}

/** Hold load as a fraction 0..1: what the cargo costs in speed. */
export function cargoLoad(ledger) {
  return clamp(cargoUsed(ledger) / Math.max(1, ledger.holdCapacity), 0, 1);
}

/** What a port pays for one unit of a good: dear when it buys it, cheap else. */
export function priceAt(port, good) {
  const base = good.base;
  if (port.buys === good.id) return Math.round(base * 1.9);
  if (port.sells === good.id) return Math.round(base * 0.6);
  return Math.round(base * 1.05);
}

/** What a port charges for one unit: a little more than it pays, so buying
 *  and selling at the same dock never mints gold. The money is in carrying
 *  a good from where it is cheap to where it is wanted. */
export function buyPriceAt(port, good) {
  return Math.round(priceAt(port, good) * 1.1);
}

/** Buy units of a good at a port. Returns gold spent, or 0 when it fails. */
export function buyCargo(ledger, port, good, units) {
  const free = ledger.holdCapacity - cargoUsed(ledger);
  const take = Math.min(units, free);
  if (take <= 0) return 0;
  const cost = buyPriceAt(port, good) * take;
  if (ledger.gold < cost) {
    const afford = Math.floor(ledger.gold / buyPriceAt(port, good));
    if (afford <= 0) return 0;
    ledger.gold -= buyPriceAt(port, good) * afford;
    ledger.cargo[good.id] = (ledger.cargo[good.id] ?? 0) + afford;
    return afford;
  }
  ledger.gold -= cost;
  ledger.cargo[good.id] = (ledger.cargo[good.id] ?? 0) + take;
  return take;
}

/** Sell units of a good at a port. Returns gold earned. */
export function sellCargo(ledger, port, good, units) {
  const have = ledger.cargo[good.id] ?? 0;
  const sell = Math.min(units, have);
  if (sell <= 0) return 0;
  const earned = priceAt(port, good) * sell;
  ledger.cargo[good.id] = have - sell;
  if (ledger.cargo[good.id] <= 0) delete ledger.cargo[good.id];
  ledger.gold += earned;
  ledger.traded += earned;
  return earned;
}

/** Sell everything in the hold at a port. Returns gold earned. */
export function sellAllCargo(ledger, port) {
  let earned = 0;
  for (const good of CONFIG.goods) {
    earned += sellCargo(ledger, port, good, ledger.cargo[good.id] ?? 0);
  }
  return earned;
}

/** Hire sailors at a port. Returns sailors hired. */
export function hireCrew(ledger, count) {
  const room = ledger.maxCrew - ledger.crew;
  const take = Math.min(count, room);
  const cost = CONFIG.crew.hireCost * take;
  if (take <= 0 || ledger.gold < cost) return 0;
  ledger.gold -= cost;
  ledger.crew += take;
  return take;
}

/** Buy the next cannon tier. Returns true when bought. */
export function buyCannonTier(ledger) {
  const next = ledger.cannonTier + 1;
  if (next >= CONFIG.upgrades.cannonTierCost.length) return false;
  const cost = CONFIG.upgrades.cannonTierCost[next];
  if (ledger.gold < cost) return false;
  ledger.gold -= cost;
  ledger.cannonTier = next;
  return true;
}

/** Buy a bigger hold. Returns true when bought. */
export function buyHold(ledger) {
  if (ledger.gold < CONFIG.upgrades.holdCost) return false;
  ledger.gold -= CONFIG.upgrades.holdCost;
  ledger.holdCapacity += CONFIG.upgrades.holdBonus;
  return true;
}

/** Repair the hull at a port. Returns hull points restored. */
export function repairHull(ledger, ship) {
  const missing = ship.maxHull - ship.hull;
  if (missing <= 0) return 0;
  const afford = Math.floor(ledger.gold / CONFIG.upgrades.repairCostPerHull);
  const fix = Math.min(missing, afford);
  if (fix <= 0) return 0;
  ledger.gold -= fix * CONFIG.upgrades.repairCostPerHull;
  ship.hull += fix;
  return fix;
}

/** Balls in one broadside at this cannon tier. */
export function broadsideBalls(ledger) {
  return CONFIG.upgrades.cannonBalls[ledger.cannonTier] ?? 3;
}

/** A port by id, for the trade panel. */
export function portById(id) {
  return PORTS.find((p) => p.id === id) ?? null;
}
