/* Lucky Chips: the one shared random number helper.
   Every game result comes from here. The real game uses the browser's
   crypto generator. Tests and the balance simulator can make a seeded
   generator (same seed = same results) with createRng(seed). */

function cryptoUint32() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0];
}

// Small fast seeded generator (sfc32) for tests and simulations only.
function seededUint32(seed) {
  let a = 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = (seed >>> 0) || 1;
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    const r = (t + d) | 0;
    c = (c + r) | 0;
    return r >>> 0;
  };
  for (let i = 0; i < 15; i++) next();
  return next;
}

function makeRng(nextUint32) {
  const rng = {
    // A float in [0, 1) with 53 bits of randomness.
    float() {
      const hi = nextUint32() >>> 5; // 27 bits
      const lo = nextUint32() >>> 6; // 26 bits
      return (hi * 67108864 + lo) / 9007199254740992;
    },
    // A fair whole number from 0 to n - 1 (no bias).
    int(n) {
      if (!(n >= 1) || n > 4294967296) throw new Error('rng.int: bad range ' + n);
      if (n === 1) return 0;
      const limit = 4294967296 - (4294967296 % n);
      let x;
      do { x = nextUint32(); } while (x >= limit);
      return x % n;
    },
    // Pick an index using whole-number weights, e.g. [26, 22, 17].
    weighted(weights) {
      const total = weights.reduce((s, w) => s + w, 0);
      let r = rng.int(total);
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r < 0) return i;
      }
      return weights.length - 1;
    },
    // Shuffle an array in place (Fisher-Yates) and return it.
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
  };
  return rng;
}

// The shared generator every game uses.
export const rng = makeRng(cryptoUint32);

// A yes/no roll with probability p (for example whether a round is cinematic). Rolled separately, before the result.
export const chance = (p, r = rng) => r.float() < p;

// A separate repeatable generator (for tests and balance.html only).
export function createRng(seed) {
  return makeRng(seededUint32(seed));
}

export default rng;
