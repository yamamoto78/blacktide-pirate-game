// Blacktide — A Pirate's Fortune: smoke, spray and sparks.
// One file, one job: the particles — cannon smoke, splashes, fire, debris
// and gold glints. They carry no gameplay, only the weight of a broadside.

import { clamp } from './random.js';

/** A fresh particle field. */
export function createParticles() {
  return { list: [] };
}

/** Add a puff of cannon smoke at a point, drifting with the wind. */
export function puffSmoke(particles, x, y, windDir, count = 10) {
  for (let i = 0; i < count; i++) {
    particles.list.push({
      kind: 'smoke',
      x: x + (Math.random() - 0.5) * 44,
      y: y + (Math.random() - 0.5) * 44,
      vx: Math.cos(windDir) * 12 + (Math.random() - 0.5) * 20,
      vy: Math.sin(windDir) * 12 + (Math.random() - 0.5) * 20 - 8,
      life: 1.4 + Math.random() * 0.9,
      maxLife: 2.3,
      size: 7 + Math.random() * 9,
    });
  }
}

/** Add a white spray where a ball hit the water. */
export function puffSplash(particles, x, y, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 70;
    particles.list.push({
      kind: 'spray',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 4,
    });
  }
}

/** Add fire and debris where a hull was struck. */
export function puffFire(particles, x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 60;
    particles.list.push({
      kind: 'fire',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.9,
      size: 3 + Math.random() * 6,
    });
  }
}

/** Add a golden glint where plunder floats. */
export function puffGold(particles, x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    particles.list.push({
      kind: 'gold',
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 10,
      vy: -14 - Math.random() * 14,
      life: 0.8 + Math.random() * 0.6,
      maxLife: 1.4,
      size: 2 + Math.random() * 3,
    });
  }
}

/** Advance every particle by dt seconds and drop the dead ones. */
export function updateParticles(particles, dt) {
  const alive = [];
  for (const p of particles.list) {
    p.life -= dt;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.max(0, 1 - 0.6 * dt);
    p.vy *= Math.max(0, 1 - 0.6 * dt);
    if (p.kind === 'smoke') p.size += 14 * dt;
    alive.push(p);
  }
  particles.list = alive;
}

/** How opaque a particle is now, from its remaining life. */
export function particleAlpha(p) {
  return clamp(p.life / p.maxLife, 0, 1);
}
