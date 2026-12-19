export interface ImageStats {
  readonly mean: number;
  readonly stdDev: number;
  readonly min: number;
  readonly max: number;
}

export function computeImageStats(plane: ArrayLike<number>): ImageStats {
  const n = plane.length;
  if (n === 0) {
    return { mean: 0, stdDev: 0, min: 0, max: 0 };
  }
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = plane[i] ?? 0;
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const mean = sum / n;
  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = (plane[i] ?? 0) - mean;
    varSum += d * d;
  }
  return {
    mean,
    stdDev: Math.sqrt(varSum / n),
    min,
    max,
  };
}

export function computeMSE(reference: ArrayLike<number>, test: ArrayLike<number>): number {
  const n = Math.min(reference.length, test.length);
  if (n === 0) {
    return 0;
  }
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const diff = (reference[i] ?? 0) - (test[i] ?? 0);
    sumSq += diff * diff;
  }
  return sumSq / n;
}

export function computePSNR(reference: ArrayLike<number>, test: ArrayLike<number>, maxVal = 255): number {
  const mse = computeMSE(reference, test);
  if (mse === 0) {
    return Infinity;
  }
  return 10 * Math.log10((maxVal * maxVal) / mse);
}

/**
 * Computes mean Structural Similarity Index (SSIM) over 8x8 windows (stride 4 for speed on large images,
 * stride 1 on small matrices). Constants follow Wang et al. (2004): K1 = 0.01, K2 = 0.03, L = 255.
 */
export function computeSSIM(
  reference: ArrayLike<number>,
  test: ArrayLike<number>,
  width: number,
  height: number,
): number {
  const L = 255;
  const C1 = (0.01 * L) ** 2;
  const C2 = (0.03 * L) ** 2;

  const win = Math.min(8, width, height);
  if (win <= 0) {
    return 1;
  }
  const winArea = win * win;
  const step = width * height > 65536 ? 4 : 1;

  let ssimSum = 0;
  let windows = 0;

  for (let y = 0; y <= height - win; y += step) {
    for (let x = 0; x <= width - win; x += step) {
      let sumX = 0;
      let sumY = 0;
      for (let wy = 0; wy < win; wy++) {
        const row = (y + wy) * width + x;
        for (let wx = 0; wx < win; wx++) {
          sumX += reference[row + wx] ?? 0;
          sumY += test[row + wx] ?? 0;
        }
      }
      const muX = sumX / winArea;
      const muY = sumY / winArea;

      let varX = 0;
      let varY = 0;
      let covXY = 0;
      for (let wy = 0; wy < win; wy++) {
        const row = (y + wy) * width + x;
        for (let wx = 0; wx < win; wx++) {
          const dx = (reference[row + wx] ?? 0) - muX;
          const dy = (test[row + wx] ?? 0) - muY;
          varX += dx * dx;
          varY += dy * dy;
          covXY += dx * dy;
        }
      }
      varX /= winArea;
      varY /= winArea;
      covXY /= winArea;

      const num = (2 * muX * muY + C1) * (2 * covXY + C2);
      const den = (muX * muX + muY * muY + C1) * (varX + varY + C2);
      ssimSum += den === 0 ? 1 : num / den;
      windows++;
    }
  }

  return windows > 0 ? ssimSum / windows : 1;
}
