// Blacktide — A Pirate's Fortune: the charted sea.
// One file, one job: the world itself — islands, ports, the wind, and the
// swell that carries every hull. Nothing here knows about the player.

import { CONFIG, PORTS, ISLANDS } from './config.js';
import { clamp, mulberry32, range, wrapAngle } from './random.js';

/** Build the world from a seed: ports, islands, wind and swell phase. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    time: 0,
    windDir: range(rng, 0, Math.PI * 2), // where the wind blows *toward*
    windStrength: CONFIG.wind.baseStrength,
    gustPhase: range(rng, 0, Math.PI * 2),
    ports: PORTS.map((p) => ({ ...p, dockRadius: 170 })),
    islands: ISLANDS.map((i) => ({ ...i })),
    // Decorative swell: a few slow sine fields, drawn as moving foam.
    swells: [
      { dir: range(rng, 0, Math.PI * 2), speed: 9, spacing: 90, phase: range(rng, 0, 6) },
      { dir: range(rng, 0, Math.PI * 2), speed: 14, spacing: 140, phase: range(rng, 0, 6) },
      { dir: range(rng, 0, Math.PI * 2), speed: 6, spacing: 60, phase: range(rng, 0, 6) },
    ],
    // Drifting clouds, purely for the look of the sea.
    clouds: Array.from({ length: 14 }, () => ({
      x: range(rng, 0, CONFIG.worldWidth),
      y: range(rng, 0, CONFIG.worldHeight),
      r: range(rng, 60, 150),
      speed: range(rng, 4, 10),
    })),
    // Gulls that circle the ports.
    gulls: Array.from({ length: 9 }, (_, i) => ({
      port: i % 3,
      angle: range(rng, 0, Math.PI * 2),
      radius: range(rng, 90, 200),
      speed: range(rng, 0.25, 0.5),
    })),
  };
}

/** Advance wind and weather by dt seconds. The wind veers slowly and gusts. */
export function updateWorld(world, dt) {
  world.time += dt;
  world.windDir = wrapAngle(
    world.windDir + CONFIG.wind.shiftRate * dt * Math.sin(world.time * 0.05 + 1.7),
  );
  const gust = Math.sin((world.time / CONFIG.wind.gustPeriod) * Math.PI * 2 + world.gustPhase);
  world.windStrength = clamp(
    CONFIG.wind.baseStrength + CONFIG.wind.gustStrength * gust,
    0.15,
    1,
  );
  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.r > CONFIG.worldWidth) cloud.x = -cloud.r;
  }
  for (const gull of world.gulls) {
    gull.angle += gull.speed * dt;
  }
}

/**
 * How fast the wind lets a ship sail on a heading, as a factor of her best
 * speed. Running before the wind is fast; pointing into it is barely moving.
 * A ship in irons can still creep, so the player is never truly becalmed.
 */
export function windFactor(world, heading) {
  const alignment = Math.cos(heading - world.windDir);
  let factor;
  if (alignment >= 0) {
    // Abeam 0.85, running before the wind 1.35.
    factor = 0.85 + 0.5 * alignment ** 1.5;
  } else {
    // Close-hauled falls away fast: 0.25 dead in irons, still creeping.
    factor = 0.85 - 0.6 * (-alignment) ** 1.5;
  }
  return clamp(factor, 0.25, 1.35) * (0.7 + 0.3 * world.windStrength);
}

/** True if the point is on land (inside an island or a port's shore). */
export function isLand(world, x, y) {
  for (const island of world.islands) {
    const dx = x - island.x;
    const dy = y - island.y;
    if (dx * dx + dy * dy < island.r * island.r) return true;
  }
  for (const port of world.ports) {
    const dx = x - port.x;
    const dy = y - port.y;
    if (dx * dx + dy * dy < 95 * 95) return true;
  }
  return false;
}

/** The nearest port within docking range of a point, or null. */
export function portInRange(world, x, y) {
  for (const port of world.ports) {
    const dx = x - port.x;
    const dy = y - port.y;
    if (dx * dx + dy * dy < port.dockRadius * port.dockRadius) return port;
  }
  return null;
}

/** Keep a point inside the charted sea. */
export function clampToWorld(x, y, margin = 40) {
  return {
    x: clamp(x, margin, CONFIG.worldWidth - margin),
    y: clamp(y, margin, CONFIG.worldHeight - margin),
  };
}
