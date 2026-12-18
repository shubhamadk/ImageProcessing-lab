/** Window reducers for the Unit 4 restoration filters. Each takes the window values and returns one output value. */

const nonPositive = (win: Float32Array): boolean => {
  for (let i = 0; i < win.length; i++) if (win[i] <= 0) return true;
  return false;
};

/** Geometric mean: (Π v)^(1/n). Any zero in the window makes the product, and so the result, zero. */
export function reduceGeometric(win: Float32Array): number {
  if (nonPositive(win)) return 0;
  let s = 0;
  for (let i = 0; i < win.length; i++) s += Math.log(win[i]);
  return Math.exp(s / win.length);
}

/** Harmonic mean: n / Σ(1/v). Works for salt noise, fails for pepper: any zero gives zero. */
export function reduceHarmonic(win: Float32Array): number {
  if (nonPositive(win)) return 0;
  let s = 0;
  for (let i = 0; i < win.length; i++) s += 1 / win[i];
  return win.length / s;
}

/**
 * Contraharmonic mean of order Q: Σ v^(Q+1) / Σ v^Q.
 * Positive Q removes pepper, negative Q removes salt, Q = 0 is the arithmetic mean, Q = −1 the harmonic mean.
 * Values are divided by `peak` first so large exponents cannot overflow. For Q < 0 a zero in the window gives 0
 * (the limit of the ratio as the zero grows); when every value is zero the result is 0.
 */
export function contraharmonic(Q: number, peak = 255): (win: Float32Array) => number {
  return (win) => {
    let num = 0;
    let den = 0;
    for (let i = 0; i < win.length; i++) {
      const u = win[i] / peak;
      if (u <= 0) {
        if (Q < 0) return 0;
        continue; // 0^Q = 0 for Q > 0, and 0^0 counts as 1
      }
      num += Math.pow(u, Q + 1);
      den += Math.pow(u, Q);
    }
    if (Q === 0) return win.reduce((a, b) => a + b, 0) / win.length;
    return den === 0 ? 0 : (peak * num) / den;
  };
}

/** Midpoint of the smallest and largest values (the window is sorted ascending). */
export const reduceMidpoint = (win: Float32Array): number => (win[0] + win[win.length - 1]) / 2;

/** Alpha-trimmed mean: sort, drop the d/2 lowest and d/2 highest values, average the rest. */
export function alphaTrimmed(d: number): (win: Float32Array) => number {
  return (win) => {
    const t = Math.min(win.length - 1, Math.max(0, d)) >> 1;
    let s = 0;
    for (let i = t; i < win.length - t; i++) s += win[i];
    return s / (win.length - 2 * t);
  };
}
