// random.js — seeded RNG for EMBERFALL DUELS. Every roll in the game
// (shuffles, AI tie-breaks, draft offers) flows through one mulberry32
// stream, so ?seed=N plus the same inputs always replays the same duel.
// The generator state is a single integer, which keeps save/load trivial.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const rng = {
    next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) {
      return Math.floor(rng.next() * n);
    },
    pick(arr) {
      return arr[rng.int(arr.length)];
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    },
    state() {
      return s >>> 0;
    },
    restore(v) {
      s = (v >>> 0) || 1;
    },
  };
  return rng;
}

export function seedFromQuery(search) {
  const m = /[?&]seed=(\d+)/.exec(search || '');
  return m ? parseInt(m[1], 10) >>> 0 : 20261218;
}
