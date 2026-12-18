/** Histogram equalization and specification on L gray levels. Ties in rounding go up (0.5 → 1), as in textbook tables. */
import { histogram } from './stats';

export const roundHalfUp = (v: number): number => Math.floor(v + 0.5);

export { histogram };

/** s_k = round((L − 1) · CDF(r_k)) */
export function equalizationLut(hist: Uint32Array): number[] {
  const L = hist.length;
  let n = 0;
  for (const c of hist) n += c;
  const lut: number[] = [];
  let cum = 0;
  for (let k = 0; k < L; k++) {
    cum += hist[k];
    lut.push(n === 0 ? k : roundHalfUp(((L - 1) * cum) / n));
  }
  return lut;
}

/** Cumulative table G(z_q) = round((L − 1) · CDF_target(q)) for a target shape given as non-negative weights. */
export function targetCdfTable(weights: ArrayLike<number>): number[] {
  const L = weights.length;
  let total = 0;
  for (let i = 0; i < L; i++) total += weights[i];
  const G: number[] = [];
  let cum = 0;
  for (let q = 0; q < L; q++) {
    cum += weights[q];
    G.push(total === 0 ? q : roundHalfUp(((L - 1) * cum) / total));
  }
  return G;
}

/** Map each r_k to the z_q whose G(z_q) is closest to s_k (ties: smallest q). */
export function specificationLut(hist: Uint32Array, weights: ArrayLike<number>): number[] {
  const s = equalizationLut(hist);
  const G = targetCdfTable(weights);
  return s.map((sk) => {
    let best = 0;
    let bestDist = Infinity;
    for (let q = 0; q < G.length; q++) {
      const d = Math.abs(G[q] - sk);
      if (d < bestDist) {
        bestDist = d;
        best = q;
      }
    }
    return best;
  });
}

/** Look up every pixel (input is rounded and clipped into [0, L − 1] first). */
export function applyLut(data: Float32Array, lut: number[]): Float32Array {
  const L = lut.length;
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = lut[Math.min(L - 1, Math.max(0, Math.round(data[i])))];
  return out;
}
