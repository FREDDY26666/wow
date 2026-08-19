// Seeded PRNG (mulberry32) so dungeon layouts are reproducible per seed.
function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngInt(rng, min, max) { // inclusive
  return Math.floor(rng() * (max - min + 1)) + min;
}

function rngChoice(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function rngChance(rng, p) {
  return rng() < p;
}
