import { clampByte } from './image.ts';

export type NoiseModelId =
  | 'gaussian'
  | 'salt-and-pepper'
  | 'uniform'
  | 'rayleigh'
  | 'exponential'
  | 'erlang'
  | 'periodic';

export interface NoiseConfig {
  readonly model: NoiseModelId;
  readonly seed: number;
  // Gaussian
  readonly mean?: number;
  readonly sigma?: number;
  // Salt-and-pepper
  readonly saltProb?: number;
  readonly pepperProb?: number;
  // Uniform
  readonly low?: number;
  readonly high?: number;
  // Rayleigh / Exponential / Erlang
  readonly scale?: number;
  readonly shapeK?: number;
  // Periodic
  readonly amplitude?: number;
  readonly freqU?: number;
  readonly freqV?: number;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) so noise experiments are reproducible.
 */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleGaussian(rng: () => number, mean: number, sigma: number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + sigma * z0;
}

function sampleExponential(rng: () => number, scale: number): number {
  const u = Math.max(1e-12, 1 - rng());
  return -scale * Math.log(u);
}

/**
 * Adds deterministic noise to a single-channel 8-bit grayscale image.
 */
export function applyNoise(
  clean: Uint8ClampedArray,
  width: number,
  height: number,
  config: NoiseConfig,
): Uint8ClampedArray {
  const rng = createSeededRng(config.seed);
  const out = new Uint8ClampedArray(clean.length);

  if (config.model === 'periodic') {
    const amp = config.amplitude ?? 35;
    const u0 = config.freqU ?? 12;
    const v0 = config.freqV ?? 12;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const delta =
          amp * Math.sin(2 * Math.PI * ((u0 * x) / Math.max(1, width) + (v0 * y) / Math.max(1, height)));
        out[idx] = clampByte(Math.round((clean[idx] ?? 0) + delta));
      }
    }
    return out;
  }

  if (config.model === 'salt-and-pepper') {
    const ps = Math.max(0, Math.min(0.5, config.saltProb ?? 0.04));
    const pp = Math.max(0, Math.min(0.5, config.pepperProb ?? 0.04));
    for (let i = 0; i < clean.length; i++) {
      const r = rng();
      if (r < ps) {
        out[i] = 255;
      } else if (r < ps + pp) {
        out[i] = 0;
      } else {
        out[i] = clean[i] ?? 0;
      }
    }
    return out;
  }

  for (let i = 0; i < clean.length; i++) {
    const base = clean[i] ?? 0;
    let delta = 0;

    if (config.model === 'gaussian') {
      delta = sampleGaussian(rng, config.mean ?? 0, config.sigma ?? 20);
    } else if (config.model === 'uniform') {
      const lo = config.low ?? -35;
      const hi = config.high ?? 35;
      delta = lo + (hi - lo) * rng();
    } else if (config.model === 'rayleigh') {
      const b = Math.max(1, config.scale ?? 25);
      const u = Math.max(1e-12, 1 - rng());
      delta = b * Math.sqrt(-2 * Math.log(u));
    } else if (config.model === 'exponential') {
      const scale = Math.max(1, config.scale ?? 25);
      delta = sampleExponential(rng, scale);
    } else if (config.model === 'erlang') {
      const k = Math.max(1, Math.min(10, Math.round(config.shapeK ?? 3)));
      const scale = Math.max(1, config.scale ?? 12);
      let sum = 0;
      for (let j = 0; j < k; j++) {
        sum += sampleExponential(rng, scale);
      }
      delta = sum;
    }

    out[i] = clampByte(Math.round(base + delta));
  }

  return out;
}
