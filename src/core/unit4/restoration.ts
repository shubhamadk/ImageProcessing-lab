import { sampleWithBorder } from '../border.ts';
import { computeImageStats } from '../metrics.ts';
import type { BorderMode } from '../types.ts';

export type Unit4FilterKind =
  | 'geometric-mean'
  | 'harmonic-mean'
  | 'contraharmonic-mean'
  | 'midpoint'
  | 'alpha-trimmed';

/**
 * Applies non-linear spatial restoration filters (mean family and order-statistic family)
 * in double-precision floating point with configurable border handling.
 */
export function applyRestorationFilter(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  size: number,
  borderMode: BorderMode,
  kind: Unit4FilterKind,
  param = 0,
): Float64Array {
  const s = Math.max(3, size | 1);
  const half = Math.floor(s / 2);
  const mn = s * s;
  const out = new Float64Array(width * height);
  const win = new Float64Array(mn);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let idx = 0;
      for (let dy = -half; dy <= half; dy++) {
        for (let dx = -half; dx <= half; dx++) {
          win[idx++] = sampleWithBorder(plane, width, height, x + dx, y + dy, borderMode);
        }
      }

      if (kind === 'geometric-mean') {
        let logSum = 0;
        let hasZero = false;
        for (let i = 0; i < mn; i++) {
          const v = win[i] ?? 0;
          if (v <= 0) {
            hasZero = true;
            break;
          }
          logSum += Math.log(v);
        }
        out[y * width + x] = hasZero ? 0 : Math.exp(logSum / mn);
      } else if (kind === 'harmonic-mean') {
        let invSum = 0;
        let hasZero = false;
        for (let i = 0; i < mn; i++) {
          const v = win[i] ?? 0;
          if (v <= 0) {
            hasZero = true;
            break;
          }
          invSum += 1 / v;
        }
        out[y * width + x] = hasZero || invSum === 0 ? 0 : mn / invSum;
      } else if (kind === 'contraharmonic-mean') {
        const q = param;
        let num = 0;
        let den = 0;
        let zeroPenalty = false;
        for (let i = 0; i < mn; i++) {
          const v = win[i] ?? 0;
          if (v <= 0 && q < 0) {
            zeroPenalty = true;
            break;
          }
          if (v === 0 && q === 0) {
            den += 1;
            continue;
          }
          const base = Math.max(0, v);
          num += Math.pow(base, q + 1);
          den += Math.pow(base, q);
        }
        out[y * width + x] = zeroPenalty || den === 0 ? 0 : num / den;
      } else if (kind === 'midpoint') {
        let minV = Infinity;
        let maxV = -Infinity;
        for (let i = 0; i < mn; i++) {
          const v = win[i] ?? 0;
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
        out[y * width + x] = 0.5 * (minV + maxV);
      } else {
        // alpha-trimmed mean: param = d (even integer trimmed total, d/2 from each end)
        const d = Math.max(0, Math.min(mn - 1, Math.round(param / 2) * 2));
        const trimEach = Math.floor(d / 2);
        win.sort();
        let sum = 0;
        let count = 0;
        for (let i = trimEach; i < mn - trimEach; i++) {
          sum += win[i] ?? 0;
          count++;
        }
        out[y * width + x] = count > 0 ? sum / count : 0;
      }
    }
  }

  return out;
}

/**
 * Estimates local noise variance across non-overlapping patches (selecting the flattest 25% of blocks
 * as flat strips, matching the image-strip estimation method from Unit 4).
 */
export function estimateNoiseFromFlatStrips(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  blockSize = 16,
): {
  patchCount: number;
  meanIntensity: number;
  estimatedSigma: number;
  estimatedVariance: number;
  localStdMap: Float64Array;
} {
  const b = Math.max(4, Math.min(blockSize, width, height));
  const blockVars: Array<{ mean: number; variance: number }> = [];
  const localStdMap = new Float64Array(width * height);

  for (let by = 0; by + b <= height; by += b) {
    for (let bx = 0; bx + b <= width; bx += b) {
      const vals = new Float64Array(b * b);
      let idx = 0;
      for (let y = 0; y < b; y++) {
        for (let x = 0; x < b; x++) {
          vals[idx++] = plane[(by + y) * width + (bx + x)] ?? 0;
        }
      }
      const stats = computeImageStats(vals);
      const variance = stats.stdDev * stats.stdDev;
      blockVars.push({ mean: stats.mean, variance });
      const scaledStd = Math.min(255, stats.stdDev * 4);
      for (let y = 0; y < b; y++) {
        for (let x = 0; x < b; x++) {
          localStdMap[(by + y) * width + (bx + x)] = scaledStd;
        }
      }
    }
  }

  if (blockVars.length === 0) {
    const overall = computeImageStats(plane);
    return {
      patchCount: 1,
      meanIntensity: overall.mean,
      estimatedSigma: overall.stdDev,
      estimatedVariance: overall.stdDev * overall.stdDev,
      localStdMap,
    };
  }

  blockVars.sort((a, c) => a.variance - c.variance);
  const take = Math.max(1, Math.ceil(blockVars.length * 0.25));
  let meanSum = 0;
  let varSum = 0;
  for (let i = 0; i < take; i++) {
    meanSum += blockVars[i]!.mean;
    varSum += blockVars[i]!.variance;
  }
  const estimatedVariance = varSum / take;

  return {
    patchCount: take,
    meanIntensity: meanSum / take,
    estimatedSigma: Math.sqrt(estimatedVariance),
    estimatedVariance,
    localStdMap,
  };
}
