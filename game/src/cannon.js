// Blacktide — A Pirate's Fortune: cannon fire.
// One file, one job: broadsides — the arc on the water, the balls in flight,
// the splash, the smoke and the hole they leave in a hull.

import { CONFIG } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { bearingTo, inBroadsideArc, shipDistance } from './ship.js';

/** A fresh broadside manager: balls in flight and reload timers. */
export function createCannon() {
  return {
    balls: [], // {x, y, vx, vy, life, fromPlayer}
    reload: 0, // seconds until the player's guns are ready
    enemyReloads: new Map(), // enemy id -> seconds until its guns are ready
  };
}

/** Seconds a broadside takes to load, given the crew on deck. */
export function reloadTime(crew, maxCrew) {
  const hands = 0.6 + 0.7 * clamp(crew / Math.max(1, maxCrew), 0, 1);
  return CONFIG.ship.baseReload / hands;
}

/**
 * Fire a broadside from a hull toward a side ('port' | 'starboard').
 * Balls spread across the arc with the wind nudging them downwind.
 * Returns the balls fired, or an empty array when the guns are not ready.
 */
export function fireBroadside(cannon, hull, side, count, world, fromPlayer, now) {
  if (fromPlayer && cannon.reload > 0) return [];
  const beam = hull.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2);
  const fired = [];
  for (let i = 0; i < count; i++) {
    const spread = (i / Math.max(1, count - 1) - 0.5) * CONFIG.ship.broadsideSpread * 1.6;
    const angle = beam + spread;
    const muzzle = 30;
    const ball = {
      x: hull.x + Math.cos(hull.heading) * 10 + Math.cos(angle) * muzzle,
      y: hull.y + Math.sin(hull.heading) * 10 + Math.sin(angle) * muzzle,
      vx: Math.cos(angle) * CONFIG.ship.ballSpeed + Math.cos(world.windDir) * 14 * world.windStrength,
      vy: Math.sin(angle) * CONFIG.ship.ballSpeed + Math.sin(world.windDir) * 14 * world.windStrength,
      life: CONFIG.ship.broadsideRange / CONFIG.ship.ballSpeed,
      fromPlayer,
      born: now,
    };
    cannon.balls.push(ball);
    fired.push(ball);
  }
  return fired;
}

/**
 * Fly the balls for dt seconds. A ball that reaches a hull hurts it; one
 * that runs out of range splashes. Returns the hit events of this step.
 */
export function updateCannon(cannon, dt, ships, onSplash) {
  const events = [];
  const alive = [];
  for (const ball of cannon.balls) {
    ball.life -= dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    let spent = ball.life <= 0;
    if (!spent) {
      for (const ship of ships) {
        if (ship.dead) continue;
        if (ball.fromPlayer === ship.isPlayer) continue;
        const dx = ball.x - ship.x;
        const dy = ball.y - ship.y;
        if (dx * dx + dy * dy < 30 * 30) {
          events.push({ ball, ship, damage: ball.fromPlayer ? CONFIG.ship.ballDamage : CONFIG.enemy.ballDamage });
          spent = true;
          break;
        }
      }
    }
    if (spent) {
      if (ball.life <= 0) onSplash?.(ball.x, ball.y);
      continue;
    }
    alive.push(ball);
  }
  cannon.balls = alive;
  if (cannon.reload > 0) cannon.reload -= dt;
  for (const [id, t] of cannon.enemyReloads) {
    cannon.enemyReloads.set(id, t - dt);
  }
  return events;
}

/** The broadside arc a hull can throw shot into, for drawing on the water. */
export function broadsideArc(hull, side) {
  const beam = hull.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2);
  return {
    x: hull.x,
    y: hull.y,
    angle: beam,
    spread: CONFIG.ship.broadsideSpread,
    range: CONFIG.ship.broadsideRange,
  };
}

/** Which side of hull a does point p lie on: 'port', 'starboard', or neither. */
export function sideOf(hull, px, py) {
  const toPoint = bearingTo(hull, { x: px, y: py });
  const rel = wrapAngle(toPoint - hull.heading);
  if (rel > 0.25 && rel < Math.PI - 0.25) return 'starboard';
  if (rel < -0.25 && rel > -Math.PI + 0.25) return 'port';
  return null;
}

/** True if a target is worth shooting at from this hull on this side. */
export function canHit(hull, target, side) {
  return shipDistance(hull, target) <= CONFIG.ship.broadsideRange
    && inBroadsideArc(hull, target, side);
}
