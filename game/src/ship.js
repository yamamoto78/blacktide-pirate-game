// Blacktide — A Pirate's Fortune: how a ship sails.
// One file, one job: hull physics — helm, sails, wind, grounding, ramming.
// It knows nothing about pirates or ports, only wood, wind and water.

import { CONFIG } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { clampToWorld, isLand, windFactor } from './world.js';

/** A fresh hull at a position, pointed at a heading (radians, 0 = east). */
export function createShip(x, y, heading) {
  return {
    x,
    y,
    heading,
    speed: 0, // px/s along the heading
    sail: 0, // 0 = bare poles … 3 = full sail
    hull: CONFIG.ship.maxHull,
    maxHull: CONFIG.ship.maxHull,
    turnInput: 0, // -1 port, 0 none, +1 starboard
    sailInput: 0, // -1 strike sail, +1 set sail
    grounded: false,
    ramCooldown: 0,
  };
}

/**
 * Sail a hull for dt seconds. The helm answers at once; the swell never
 * takes the wheel away. Returns true when the hull scraped land.
 */
export function updateShip(ship, world, dt, opts = {}) {
  const load = opts.load ?? 0; // 0..1 of hold filled: cargo drags her down
  const guns = opts.guns ?? 0; // cannon tiers: guns drag her down too
  const crewFactor = opts.crewFactor ?? 1; // hands on deck trim her faster

  // Sail handling: one press sets or strikes a sail, and she answers.
  if (ship.sailInput > 0) ship.sail = Math.min(CONFIG.ship.sailSteps, ship.sail + 1);
  if (ship.sailInput < 0) ship.sail = Math.max(0, ship.sail - 1);
  ship.sailInput = 0;

  // The helm turns her; she turns faster with way on and hands to trim.
  const turnAuthority = 0.35 + 0.65 * Math.min(1, Math.abs(ship.speed) / 90);
  ship.heading = wrapAngle(
    ship.heading + ship.turnInput * CONFIG.ship.turnRate * turnAuthority * crewFactor * dt,
  );

  // The wind decides her best speed on this point of sail.
  const sailFraction = ship.sail / CONFIG.ship.sailSteps;
  const best = CONFIG.ship.maxSpeed
    * sailFraction
    * windFactor(world, ship.heading)
    * (1 - CONFIG.cargo.weightPerUnit * 24 * load)
    * (1 - CONFIG.cargo.gunWeight * guns);
  ship.speed += (best - ship.speed) * Math.min(1, CONFIG.ship.drag * dt * 2);
  if (ship.sail === 0) ship.speed += (0 - ship.speed) * Math.min(1, 1.4 * dt);

  // Move, but never into land: the bow checks the water ahead, and the hull
  // slides along a shore instead of grinding through it. A hard grounding
  // costs a little hull once, not a slow death.
  const stepX = Math.cos(ship.heading) * ship.speed * dt;
  const stepY = Math.sin(ship.heading) * ship.speed * dt;
  const bowOnLand = (x, y) =>
    isLand(world, x + Math.cos(ship.heading) * 26, y + Math.sin(ship.heading) * 26);
  let nx = ship.x + stepX;
  let ny = ship.y + stepY;
  let grounded = false;
  if (bowOnLand(nx, ny)) {
    grounded = true;
    if (!bowOnLand(ship.x + stepX, ship.y)) {
      nx = ship.x + stepX;
      ny = ship.y;
    } else if (!bowOnLand(ship.x, ship.y + stepY)) {
      nx = ship.x;
      ny = ship.y + stepY;
    } else {
      nx = ship.x;
      ny = ship.y;
    }
    if (Math.abs(ship.speed) > 30 && ship.ramCooldown <= 0) {
      ship.hull = Math.max(0, ship.hull - 8);
      ship.ramCooldown = 1;
    }
    ship.speed *= Math.max(0, 1 - 4 * dt);
  }
  const clamped = clampToWorld(nx, ny);
  ship.x = clamped.x;
  ship.y = clamped.y;
  ship.grounded = grounded;
  if (ship.ramCooldown > 0) ship.ramCooldown -= dt;
  return grounded;
}

/** Distance between two hulls. */
export function shipDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/** Bearing from hull a to hull b, in radians. */
export function bearingTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** True if hull b lies within hull a's broadside arc on the given side. */
export function inBroadsideArc(a, b, side, range = CONFIG.ship.broadsideRange) {
  if (shipDistance(a, b) > range) return false;
  const toTarget = bearingTo(a, b);
  // A broadside fires abeam: 90 degrees off the bow, on the chosen side.
  const beam = a.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2);
  return Math.abs(wrapAngle(toTarget - beam)) < CONFIG.ship.broadsideSpread;
}

/** Clamp a hull's health into its range. */
export function damageShip(ship, amount) {
  ship.hull = clamp(ship.hull - amount, 0, ship.maxHull);
  return ship.hull <= 0;
}
