// Blacktide — A Pirate's Fortune: a tiny seeded random number generator.
// One file, one job: deterministic dice, so a screenshot seed replays exactly.

/** mulberry32: a small, fast seeded PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a PRNG. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick an integer in [min, max] from a PRNG. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of an array from a PRNG. */
export function pick(rng, array) {
  return array[Math.floor(rng() * array.length)];
}

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Wrap an angle into (-PI, PI]. */
export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle <= -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** Shortest signed turn from angle `from` toward angle `to`. */
export function angleDelta(from, to) {
  return wrapAngle(to - from);
}
