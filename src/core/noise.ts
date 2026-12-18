/** Seeded random numbers and the noise models of Unit 4. Same seed, same noise, on every machine. */

export type Rand = () => number;

/** mulberry32: small, fast, good enough for teaching. Returns numbers in [0, 1). */
export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform in (0, 1], safe to take a logarithm of. */
const open01 = (rand: Rand): number => 1 - rand();

export function gaussianField(n: number, mean: number, sigma: number, rand: Rand): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 2) {
    const r = Math.sqrt(-2 * Math.log(open01(rand)));
    const t = 2 * Math.PI * rand();
    out[i] = mean + sigma * r * Math.cos(t);
    if (i + 1 < n) out[i + 1] = mean + sigma * r * Math.sin(t);
  }
  return out;
}

export function uniformField(n: number, a: number, b: number, rand: Rand): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = a + (b - a) * rand();
  return out;
}

/** Rayleigh with p(z) = (2/b)(z − a) e^{−(z − a)²/b} for z ≥ a. */
export function rayleighField(n: number, a: number, b: number, rand: Rand): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = a + Math.sqrt(-b * Math.log(open01(rand)));
  return out;
}

/** Exponential with p(z) = a e^{−a z} for z ≥ 0. */
export function exponentialField(n: number, a: number, rand: Rand): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = -Math.log(open01(rand)) / a;
  return out;
}

/** Erlang (gamma with integer shape b): the sum of b exponentials of rate a. */
export function erlangField(n: number, a: number, b: number, rand: Rand): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < b; k++) s += -Math.log(open01(rand));
    out[i] = s / a;
  }
  return out;
}

/** A sinusoid with u0 cycles across the width and v0 cycles down the height. */
export function periodicField(w: number, h: number, amplitude: number, u0: number, v0: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = amplitude * Math.sin(2 * Math.PI * ((u0 * x) / w + (v0 * y) / h));
  return out;
}

/** Add a noise field, then round and clip to [0, peak], because a noisy photograph is still an 8-bit image. */
export function addField(src: Float32Array, field: Float32Array, peak: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = Math.min(peak, Math.max(0, Math.round(src[i] + field[i])));
  return out;
}

/** One draw per pixel: below pepper → 0, next ps → salt. */
export function saltPepper(src: Float32Array, ps: number, pp: number, peak: number, rand: Rand): Float32Array {
  const out = Float32Array.from(src);
  for (let i = 0; i < out.length; i++) {
    const u = rand();
    if (u < pp) out[i] = 0;
    else if (u < pp + ps) out[i] = peak;
  }
  return out;
}
