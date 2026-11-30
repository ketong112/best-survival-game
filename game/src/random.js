// Ember Isle — tiny seeded random generator.
// mulberry32: small, fast, deterministic. The same seed always grows
// the same island, so screenshots and play-tests are reproducible.

// Returns a function that yields numbers in [0, 1).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one element of an array with the seeded rng.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A number in [min, max) with the seeded rng.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] with the seeded rng.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
