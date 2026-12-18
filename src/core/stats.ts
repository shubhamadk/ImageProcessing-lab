/** Histogram and error measures. */

/** Count pixels per level. Values are rounded and clipped into [0, levels - 1]. */
export function histogram(values: ArrayLike<number>, levels = 256): Uint32Array {
  const h = new Uint32Array(levels);
  for (let i = 0; i < values.length; i++) {
    const k = Math.min(levels - 1, Math.max(0, Math.round(values[i])));
    h[k]++;
  }
  return h;
}

/** Mean and (population) standard deviation computed from a histogram. */
export function histogramStats(h: Uint32Array): { mean: number; std: number } {
  let n = 0;
  let sum = 0;
  for (let k = 0; k < h.length; k++) {
    n += h[k];
    sum += k * h[k];
  }
  if (n === 0) return { mean: 0, std: 0 };
  const mean = sum / n;
  let v = 0;
  for (let k = 0; k < h.length; k++) v += h[k] * (k - mean) ** 2;
  return { mean, std: Math.sqrt(v / n) };
}

export function mse(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error('Images must have the same size');
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return s / a.length;
}

/** PSNR in dB for the given peak value. Infinity when the images are identical. */
export function psnr(a: ArrayLike<number>, b: ArrayLike<number>, peak = 255): number {
  const e = mse(a, b);
  return e === 0 ? Infinity : 10 * Math.log10((peak * peak) / e);
}
