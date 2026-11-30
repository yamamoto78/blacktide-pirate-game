// Blacktide — A Pirate's Fortune: the sails on the horizon.
// One file, one job: enemy ships — what they are, how they hunt, and when
// they break off. The sea is empty without someone else wanting your gold.

import { CONFIG } from './config.js';
import { mulberry32, pick, range, wrapAngle } from './random.js';
import { bearingTo, createShip, damageShip, shipDistance, updateShip } from './ship.js';
import { canHit, fireBroadside } from './cannon.js';

/** A fresh enemy captain: kind, hull, temper and a grudge. */
export function createEnemy(id, x, y, heading, kind, rng) {
  const hull = kind === 'frigate' ? CONFIG.enemy.frigateHull : CONFIG.enemy.corsairHull;
  const ship = createShip(x, y, heading);
  ship.hull = hull;
  ship.maxHull = hull;
  ship.sail = 3;
  return {
    id,
    kind, // 'frigate' (navy, slow, hard) or 'corsair' (rival pirate, fast, thin)
    ship,
    isPlayer: false,
    dead: false,
    state: 'approach', // approach | broadside | flee
    stateTime: 0,
    bounty: kind === 'frigate' ? 60 : 40,
    plunder: range(rng, 0.7, 1.3),
  };
}

/** Spawn a new sail on the horizon, just off the player's screen edge. */
export function spawnEnemy(nextId, player, world, rng) {
  const angle = rng() * Math.PI * 2;
  const dist = 900 + rng() * 500;
  const x = player.x + Math.cos(angle) * dist;
  const y = player.y + Math.sin(angle) * dist;
  const clampedX = Math.max(60, Math.min(CONFIG.worldWidth - 60, x));
  const clampedY = Math.max(60, Math.min(CONFIG.worldHeight - 60, y));
  const kind = rng() < 0.45 ? 'frigate' : 'corsair';
  return createEnemy(nextId, clampedX, clampedY, bearingTo({ x: clampedX, y: clampedY }, player), kind, rng);
}

/**
 * Steer one enemy for dt seconds. A frigate closes to broadside range and
 * trades shot; a corsair slashes past, fires, and comes about for another
 * pass. A beaten enemy strikes her colours and runs for the horizon.
 */
export function updateEnemy(enemy, player, world, cannon, dt, effects) {
  const ship = enemy.ship;
  if (enemy.dead) return;
  enemy.stateTime += dt;
  const dist = shipDistance(ship, player);
  const toPlayer = bearingTo(ship, player);

  if (ship.hull < ship.maxHull * 0.25 && enemy.state !== 'flee') {
    enemy.state = 'flee';
    enemy.stateTime = 0;
  }

  let desired;
  if (enemy.state === 'flee') {
    desired = toPlayer + Math.PI; // run away, straight downwind of the player
    if (enemy.stateTime > 12) enemy.dead = true; // escaped over the horizon
  } else if (dist > CONFIG.enemy.fireRange * 0.9) {
    desired = toPlayer;
    enemy.state = 'approach';
  } else {
    // Hold a broadside bearing: sail across the player's bow, guns to bear.
    const side = Math.sin(wrapAngle(toPlayer - ship.heading)) > 0 ? 1 : -1;
    desired = toPlayer + side * (Math.PI / 2) * 0.9;
    enemy.state = 'broadside';
  }

  // Steer toward the desired heading, no faster than her helm allows.
  const turn = wrapAngle(desired - ship.heading);
  ship.turnInput = Math.abs(turn) < 0.05 ? 0 : Math.sign(turn);
  ship.sail = enemy.kind === 'corsair' ? 3 : 2;
  updateShip(ship, world, dt, { load: 0, guns: 0, crewFactor: 1 });

  // Fire when a broadside bears, on her own reload.
  const reload = cannon.enemyReloads.get(enemy.id) ?? 0;
  if (reload <= 0 && dist < CONFIG.enemy.fireRange) {
    const side = canHit(ship, player, 'port') ? 'port'
      : canHit(ship, player, 'starboard') ? 'starboard' : null;
    if (side) {
      const balls = fireBroadside(cannon, ship, side, enemy.kind === 'frigate' ? 4 : 3, world, false, world.time);
      if (balls.length > 0) {
        cannon.enemyReloads.set(enemy.id, CONFIG.enemy.fireCooldown);
        effects?.onEnemyFire?.(enemy, side);
      }
    }
  }

  // Ramming: a collision hurts both hulls.
  if (dist < 52 && ship.ramCooldown <= 0) {
    damageShip(ship, CONFIG.ship.ramDamage);
    damageShip(player, CONFIG.ship.ramDamage);
    ship.ramCooldown = 1.5;
    player.ramCooldown = 1.5;
    effects?.onRam?.(enemy);
  }
}

/** Sink an enemy: returns the plunder floating where she went down. */
export function sinkEnemy(enemy, rng) {
  enemy.dead = true;
  const gold = Math.round(enemy.bounty * enemy.plunder);
  return {
    x: enemy.ship.x,
    y: enemy.ship.y,
    gold,
    cargo: Math.max(1, Math.round(CONFIG.enemy.plunderCargo * enemy.plunder)),
    kind: enemy.kind,
  };
}

/** A name for the kill feed, so every sunk ship has a story. */
export function enemyName(enemy, rng) {
  const frigates = ['HMS Vigilant', 'HMS Thunderer', 'HMS Dauntless', 'HMS Revenge'];
  const corsairs = ['The Red Gull', 'The Widow\'s Kiss', 'The Black Eel', 'The Salt Fox'];
  const list = enemy.kind === 'frigate' ? frigates : corsairs;
  return pick(rng ?? mulberry32(enemy.id * 7919 + 13), list);
}
