import { sampleWithBorder } from '../border.ts';
import { computeHistogram256 } from '../image.ts';
import type { BorderMode } from '../types.ts';
import { applySpatialKernel, buildGaussianKernel } from '../unit2/spatial.ts';

export function buildPointDetectionKernel(): {
  rows: number;
  cols: number;
  weights: number[];
  divisor: number;
} {
  return {
    rows: 3,
    cols: 3,
    weights: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
    divisor: 1,
  };
}

export function buildLineDetectionKernel(
  direction: 'horizontal' | 'plus45' | 'vertical' | 'minus45',
): { rows: number; cols: number; weights: number[]; divisor: number } {
  switch (direction) {
    case 'horizontal':
      return { rows: 3, cols: 3, weights: [-1, -1, -1, 2, 2, 2, -1, -1, -1], divisor: 1 };
    case 'plus45':
      return { rows: 3, cols: 3, weights: [-1, -1, 2, -1, 2, -1, 2, -1, -1], divisor: 1 };
    case 'vertical':
      return { rows: 3, cols: 3, weights: [-1, 2, -1, -1, 2, -1, -1, 2, -1], divisor: 1 };
    case 'minus45':
      return { rows: 3, cols: 3, weights: [2, -1, -1, -1, 2, -1, -1, -1, 2], divisor: 1 };
  }
}

/**
 * Laplacian of Gaussian (Marr-Hildreth) kernel normalized to zero sum.
 */
export function buildLoGKernel(
  size: number,
  sigma: number,
): { rows: number; cols: number; weights: number[]; divisor: number } {
  const s = Math.max(3, size | 1);
  const half = Math.floor(s / 2);
  const s2 = Math.max(0.25, sigma * sigma);
  const weights: number[] = [];
  let sum = 0;

  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const r2 = dx * dx + dy * dy;
      const w = ((r2 - 2 * s2) / (s2 * s2)) * Math.exp(-r2 / (2 * s2));
      weights.push(w);
      sum += w;
    }
  }

  // Enforce zero mean so flat regions return exact 0
  const mean = sum / weights.length;
  for (let i = 0; i < weights.length; i++) {
    weights[i] = weights[i]! - mean;
  }
  return { rows: s, cols: s, weights, divisor: 1 };
}

/**
 * Detects zero-crossings in a signed LoG response above a minimum slope threshold.
 */
export function detectLoGZeroCrossings(
  response: Float64Array,
  width: number,
  height: number,
  slopeThreshold: number,
): Float64Array {
  const out = new Float64Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const pairs: ReadonlyArray<[number, number]> = [
        [response[idx - 1]!, response[idx + 1]!],
        [response[idx - width]!, response[idx + width]!],
        [response[idx - width - 1]!, response[idx + width + 1]!],
        [response[idx - width + 1]!, response[idx + width - 1]!],
      ];
      let isEdge = false;
      for (const [a, b] of pairs) {
        if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
          if (Math.abs(a - b) >= slopeThreshold) {
            isEdge = true;
            break;
          }
        }
      }
      out[idx] = isEdge ? 255 : 0;
    }
  }
  return out;
}

/**
 * Complete Canny edge detector:
 * 1. Gaussian smoothing
 * 2. Sobel gradient magnitude & angle
 * 3. Non-maximum suppression along 4 quantized directions
 * 4. Double threshold & hysteresis edge tracking
 */
export function applyCannyEdgeDetector(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  sigma: number,
  lowThreshold: number,
  highThreshold: number,
  borderMode: BorderMode,
): { edges: Float64Array; edgePixels: number } {
  const kSize = Math.max(3, Math.min(9, Math.ceil(sigma * 3) * 2 + 1));
  const gauss = buildGaussianKernel(kSize, sigma);
  const smooth = applySpatialKernel(plane, width, height, gauss, borderMode, 'correlation');

  const mag = new Float64Array(width * height);
  const dir = new Float64Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sampleWithBorder(smooth, width, height, x - 1, y - 1, borderMode);
      const tc = sampleWithBorder(smooth, width, height, x, y - 1, borderMode);
      const tr = sampleWithBorder(smooth, width, height, x + 1, y - 1, borderMode);
      const ml = sampleWithBorder(smooth, width, height, x - 1, y, borderMode);
      const mr = sampleWithBorder(smooth, width, height, x + 1, y, borderMode);
      const bl = sampleWithBorder(smooth, width, height, x - 1, y + 1, borderMode);
      const bc = sampleWithBorder(smooth, width, height, x, y + 1, borderMode);
      const br = sampleWithBorder(smooth, width, height, x + 1, y + 1, borderMode);

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const idx = y * width + x;
      mag[idx] = Math.hypot(gx, gy);
      dir[idx] = Math.atan2(gy, gx);
    }
  }

  // Non-maximum suppression
  const nms = new Float64Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const m = mag[idx]!;
      let angle = (dir[idx]! * 180) / Math.PI;
      if (angle < 0) angle += 180;

      let q = 0;
      let r = 0;
      if (angle < 22.5 || angle >= 157.5) {
        q = mag[idx + 1]!;
        r = mag[idx - 1]!;
      } else if (angle < 67.5) {
        q = mag[idx - width + 1]!;
        r = mag[idx + width - 1]!;
      } else if (angle < 112.5) {
        q = mag[idx - width]!;
        r = mag[idx + width]!;
      } else {
        q = mag[idx - width - 1]!;
        r = mag[idx + width + 1]!;
      }
      if (m >= q && m >= r) {
        nms[idx] = m;
      }
    }
  }

  // Double threshold classification: 2 = strong, 1 = weak, 0 = suppressed
  const state = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let i = 0; i < nms.length; i++) {
    const v = nms[i]!;
    if (v >= highThreshold) {
      state[i] = 2;
      stack.push(i);
    } else if (v >= lowThreshold) {
      state[i] = 1;
    }
  }

  // Hysteresis tracking from strong pixels
  while (stack.length > 0) {
    const idx = stack.pop()!;
    const cx = idx % width;
    const cy = Math.floor(idx / width);
    for (let dy = -1; dy <= 1; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        if (nx < 0 || nx >= width) continue;
        const nIdx = ny * width + nx;
        if (state[nIdx] === 1) {
          state[nIdx] = 2;
          stack.push(nIdx);
        }
      }
    }
  }

  const edges = new Float64Array(width * height);
  let edgePixels = 0;
  for (let i = 0; i < state.length; i++) {
    if (state[i] === 2) {
      edges[i] = 255;
      edgePixels++;
    }
  }

  return { edges, edgePixels };
}

/**
 * Standard Hough transform for straight lines: rho = x cos(theta) + y sin(theta).
 * Produces detected line overlay drawn over the dimmed input or the (theta, rho) accumulator.
 */
export function applyHoughLines(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  edgeThreshold: number,
  numLines: number,
  view: 'overlay' | 'accumulator',
  borderMode: BorderMode,
): { output: Float64Array; topVotes: number; detectedLines: number } {
  const { edges } = applyCannyEdgeDetector(
    plane,
    width,
    height,
    1.2,
    edgeThreshold * 0.5,
    edgeThreshold,
    borderMode,
  );

  const thetaBins = 180;
  const maxRho = Math.ceil(Math.hypot(width, height));
  const rhoBins = maxRho * 2 + 1;
  const acc = new Int32Array(thetaBins * rhoBins);

  const cosTable = new Float64Array(thetaBins);
  const sinTable = new Float64Array(thetaBins);
  for (let ti = 0; ti < thetaBins; ti++) {
    const theta = ((ti - 90) * Math.PI) / 180;
    cosTable[ti] = Math.cos(theta);
    sinTable[ti] = Math.sin(theta);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (edges[y * width + x]! < 128) continue;
      for (let ti = 0; ti < thetaBins; ti++) {
        const rho = Math.round(x * cosTable[ti]! + y * sinTable[ti]!);
        const ri = rho + maxRho;
        if (ri >= 0 && ri < rhoBins) {
          acc[ri * thetaBins + ti] = (acc[ri * thetaBins + ti] ?? 0) + 1;
        }
      }
    }
  }

  let maxVotes = 0;
  for (let i = 0; i < acc.length; i++) {
    if (acc[i]! > maxVotes) maxVotes = acc[i]!;
  }

  if (view === 'accumulator') {
    const out = new Float64Array(width * height);
    const invMax = maxVotes > 0 ? 255 / Math.log(1 + maxVotes) : 0;
    for (let y = 0; y < height; y++) {
      const ri = Math.min(rhoBins - 1, Math.floor((y * rhoBins) / height));
      for (let x = 0; x < width; x++) {
        const ti = Math.min(thetaBins - 1, Math.floor((x * thetaBins) / width));
        out[y * width + x] = Math.log(1 + acc[ri * thetaBins + ti]!) * invMax;
      }
    }
    return { output: out, topVotes: maxVotes, detectedLines: numLines };
  }

  // Non-max pick top K lines from accumulator
  const work = new Int32Array(acc);
  const picked: Array<{ ti: number; rho: number; votes: number }> = [];
  for (let k = 0; k < numLines; k++) {
    let bestV = 0;
    let bestIdx = -1;
    for (let i = 0; i < work.length; i++) {
      if (work[i]! > bestV) {
        bestV = work[i]!;
        bestIdx = i;
      }
    }
    if (bestIdx < 0 || bestV < 10) break;
    const ri = Math.floor(bestIdx / thetaBins);
    const ti = bestIdx % thetaBins;
    picked.push({ ti, rho: ri - maxRho, votes: bestV });

    // Suppress neighbourhood in Hough space
    for (let dr = -12; dr <= 12; dr++) {
      const nr = ri + dr;
      if (nr < 0 || nr >= rhoBins) continue;
      for (let dt = -6; dt <= 6; dt++) {
        const nt = ti + dt;
        if (nt < 0 || nt >= thetaBins) continue;
        work[nr * thetaBins + nt] = 0;
      }
    }
  }

  const out = new Float64Array(width * height);
  for (let i = 0; i < out.length; i++) {
    out[i] = (plane[i] ?? 0) * 0.45;
  }

  for (const line of picked) {
    const c = cosTable[line.ti]!;
    const s = sinTable[line.ti]!;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (Math.abs(x * c + y * s - line.rho) < 0.85) {
          out[y * width + x] = 255;
        }
      }
    }
  }

  return { output: out, topVotes: maxVotes, detectedLines: picked.length };
}

/**
 * Iterative Basic Global Thresholding (Gonzalez & Woods):
 * Starts at mean intensity and repeats T = 0.5 * (mu1 + mu2) until |T_new - T| < deltaT.
 */
export function computeIterativeGlobalThreshold(
  plane: ArrayLike<number>,
  deltaT = 0.5,
): { threshold: number; iterations: number; binary: Float64Array } {
  const hist = computeHistogram256(plane);
  const total = plane.length || 1;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]!;
  let t = sumAll / total;
  let iterations = 0;

  for (let it = 0; it < 50; it++) {
    let w1 = 0;
    let s1 = 0;
    let w2 = 0;
    let s2 = 0;
    for (let i = 0; i < 256; i++) {
      if (i > t) {
        w1 += hist[i]!;
        s1 += i * hist[i]!;
      } else {
        w2 += hist[i]!;
        s2 += i * hist[i]!;
      }
    }
    iterations = it + 1;
    if (w1 === 0 || w2 === 0) break;
    const nextT = 0.5 * (s1 / w1 + s2 / w2);
    if (Math.abs(nextT - t) < deltaT) {
      t = nextT;
      break;
    }
    t = nextT;
  }

  const threshold = Math.round(t);
  const binary = new Float64Array(plane.length);
  for (let i = 0; i < plane.length; i++) {
    binary[i] = (plane[i] ?? 0) > threshold ? 255 : 0;
  }

  return { threshold, iterations, binary };
}

/**
 * Otsu's optimal global thresholding maximizing between-class variance sigma_B^2.
 */
export function computeOtsuThreshold(plane: ArrayLike<number>): {
  threshold: number;
  betweenClassVariance: number;
  separabilityEta: number;
  binary: Float64Array;
} {
  const hist = computeHistogram256(plane);
  const total = plane.length || 1;
  let meanTotal = 0;
  for (let i = 0; i < 256; i++) {
    meanTotal += i * (hist[i]! / total);
  }
  let totalVar = 0;
  for (let i = 0; i < 256; i++) {
    const p = hist[i]! / total;
    totalVar += (i - meanTotal) * (i - meanTotal) * p;
  }

  let w0 = 0;
  let sum0 = 0;
  let bestT = 0;
  let bestVar = -1;

  for (let t = 0; t < 256; t++) {
    const p = hist[t]! / total;
    w0 += p;
    if (w0 === 0 || w0 >= 1) continue;
    sum0 += t * p;
    const w1 = 1 - w0;
    const mu0 = sum0 / w0;
    const mu1 = (meanTotal - sum0) / w1;
    const between = w0 * w1 * (mu0 - mu1) * (mu0 - mu1);
    if (between > bestVar) {
      bestVar = between;
      bestT = t;
    }
  }

  const binary = new Float64Array(plane.length);
  for (let i = 0; i < plane.length; i++) {
    binary[i] = (plane[i] ?? 0) > bestT ? 255 : 0;
  }

  return {
    threshold: bestT,
    betweenClassVariance: Math.max(0, bestVar),
    separabilityEta: totalVar > 1e-12 ? Math.max(0, bestVar / totalVar) : 0,
    binary,
  };
}

/**
 * Adaptive local mean thresholding using a fast integral image.
 * Foreground if f(x, y) > localMean(x, y) - C.
 */
export function applyAdaptiveThreshold(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  windowSize: number,
  offsetC: number,
): Float64Array {
  const s = Math.max(3, windowSize | 1);
  const half = Math.floor(s / 2);
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += plane[y * width + x] ?? 0;
      integral[(y + 1) * stride + (x + 1)] = integral[y * stride + (x + 1)]! + rowSum;
    }
  }

  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * stride + (x1 + 1)]! -
        integral[y0 * stride + (x1 + 1)]! -
        integral[(y1 + 1) * stride + x0]! +
        integral[y0 * stride + x0]!;
      const localMean = sum / area;
      out[y * width + x] = (plane[y * width + x] ?? 0) > localMean - offsetC ? 255 : 0;
    }
  }
  return out;
}

/**
 * Seeded Region Growing from a single seed coordinate (seedX, seedY) using
 * intensity tolerance against the seed intensity.
 */
export function applyRegionGrowing(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  seedX: number,
  seedY: number,
  tolerance: number,
  connectivity: 4 | 8 = 8,
): { output: Float64Array; regionPixels: number; seedIntensity: number } {
  const sx = Math.max(0, Math.min(width - 1, Math.round(seedX)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(seedY)));
  const seedIntensity = plane[sy * width + sx] ?? 0;

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const startIdx = sy * width + sx;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  const dirs =
    connectivity === 8
      ? [
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [-1, 1], [1, -1], [-1, -1],
        ]
      : [
          [1, 0], [-1, 0], [0, 1], [0, -1],
        ];

  let regionPixels = 0;
  while (head < tail) {
    const idx = queue[head++]!;
    regionPixels++;
    const cx = idx % width;
    const cy = Math.floor(idx / width);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx!;
      const ny = cy + dy!;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (visited[nIdx] === 1) continue;
      if (Math.abs((plane[nIdx] ?? 0) - seedIntensity) <= tolerance) {
        visited[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  const output = new Float64Array(width * height);
  for (let i = 0; i < output.length; i++) {
    output[i] = visited[i] === 1 ? 255 : (plane[i] ?? 0) * 0.25;
  }

  return { output, regionPixels, seedIntensity };
}

/**
 * Quadtree Split-and-Merge segmentation:
 * Recursively splits blocks whose intensity standard deviation exceeds `stdThreshold`
 * down to `minBlockSize`, painting each leaf block with its mean intensity.
 */
export function applySplitAndMerge(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  stdThreshold: number,
  minBlockSize = 8,
): { output: Float64Array; leafCount: number } {
  const output = new Float64Array(width * height);
  let leafCount = 0;

  const visit = (x0: number, y0: number, bw: number, bh: number) => {
    if (bw <= 0 || bh <= 0) return;
    let sum = 0;
    let sumSq = 0;
    const n = bw * bh;
    for (let y = y0; y < y0 + bh; y++) {
      for (let x = x0; x < x0 + bw; x++) {
        const v = plane[y * width + x] ?? 0;
        sum += v;
        sumSq += v * v;
      }
    }
    const mean = sum / n;
    const variance = Math.max(0, sumSq / n - mean * mean);
    const std = Math.sqrt(variance);

    if (std > stdThreshold && bw >= minBlockSize * 2 && bh >= minBlockSize * 2) {
      const hw = Math.floor(bw / 2);
      const hh = Math.floor(bh / 2);
      visit(x0, y0, hw, hh);
      visit(x0 + hw, y0, bw - hw, hh);
      visit(x0, y0 + hh, hw, bh - hh);
      visit(x0 + hw, y0 + hh, bw - hw, bh - hh);
    } else {
      leafCount++;
      for (let y = y0; y < y0 + bh; y++) {
        for (let x = x0; x < x0 + bw; x++) {
          output[y * width + x] = mean;
        }
      }
    }
  };

  visit(0, 0, width, height);
  return { output, leafCount };
}
