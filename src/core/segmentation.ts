/** Segmentation: thresholds, point and line detection, LoG, Canny, Hough lines, region growing, split and merge. */
import { boxKernel, correlate, gaussianKernel, sizeForSigma } from './filter';
import type { BorderMode } from './image';
import { histogram } from './stats';

// ---------- thresholds ----------

/**
 * Otsu's method: the t that maximises the between-class variance, with class 0 = levels ≤ t. The first maximum wins.
 * Foreground is then r > t, as in scikit-image.
 */
export function otsuThreshold(hist: ArrayLike<number>): { t: number; variance: number[] } {
  const L = hist.length;
  let total = 0, sumAll = 0;
  for (let i = 0; i < L; i++) { total += hist[i]; sumAll += i * hist[i]; }
  const variance: number[] = new Array(L).fill(0);
  let w0 = 0, sum0 = 0, best = -1, t = 0;
  for (let i = 0; i < L; i++) {
    w0 += hist[i];
    sum0 += i * hist[i];
    const w1 = total - w0;
    if (w0 === 0 || w1 === 0) continue;
    const m0 = sum0 / w0, m1 = (sumAll - sum0) / w1;
    const v = (w0 / total) * (w1 / total) * (m0 - m1) ** 2;
    variance[i] = v;
    if (v > best) { best = v; t = i; }
  }
  return { t, variance };
}

export const otsuOf = (data: ArrayLike<number>, levels = 256) => otsuThreshold(histogram(data, levels));

/** Basic iterative global threshold: start at the mean, split, average the two means, repeat until the change is below eps. */
export function iterativeThreshold(data: ArrayLike<number>, eps = 0.5, maxIter = 100): { T: number; iterations: number } {
  let T = 0;
  for (let i = 0; i < data.length; i++) T += data[i];
  T /= data.length || 1;
  for (let it = 1; it <= maxIter; it++) {
    let s1 = 0, n1 = 0, s2 = 0, n2 = 0;
    for (let i = 0; i < data.length; i++) {
      if (data[i] > T) { s1 += data[i]; n1++; } else { s2 += data[i]; n2++; }
    }
    const next = ((n1 ? s1 / n1 : T) + (n2 ? s2 / n2 : T)) / 2;
    if (Math.abs(next - T) < eps) return { T: next, iterations: it };
    T = next;
  }
  return { T, iterations: maxIter };
}

/** Local threshold: 255 where the pixel is brighter than (local mean − C). Gaussian weights use OpenCV's default σ for the window. */
export function adaptiveThreshold(src: Float32Array, w: number, h: number, size: number, C: number, mode: 'mean' | 'gaussian', border: BorderMode): { binary: Uint8Array; local: Float32Array } {
  const sigma = 0.3 * ((size - 1) * 0.5 - 1) + 0.8;
  const local = correlate(src, w, h, mode === 'mean' ? boxKernel(size) : gaussianKernel(size, sigma), border);
  const binary = new Uint8Array(w * h);
  for (let i = 0; i < binary.length; i++) binary[i] = src[i] > local[i] - C ? 1 : 0;
  return { binary, local };
}

// ---------- point, line and LoG ----------

export const POINT_KERNEL = [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]];
export const LINE_KERNELS = {
  horizontal: [[-1, -1, -1], [2, 2, 2], [-1, -1, -1]],
  plus45: [[-1, -1, 2], [-1, 2, -1], [2, -1, -1]],
  vertical: [[-1, 2, -1], [-1, 2, -1], [-1, 2, -1]],
  minus45: [[2, -1, -1], [-1, 2, -1], [-1, -1, 2]],
};
export type LineDirection = keyof typeof LINE_KERNELS | 'any';

/** Laplacian of Gaussian kernel sampled on a (2⌈3σ⌉ + 1) grid, adjusted so its weights sum to 0. */
export function logKernel(sigma: number): number[][] {
  const size = sizeForSigma(sigma);
  const c = size >> 1;
  const s2 = sigma * sigma;
  const k = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => {
      const r2 = (i - c) ** 2 + (j - c) ** 2;
      return ((r2 - 2 * s2) / (s2 * s2)) * Math.exp(-r2 / (2 * s2));
    }),
  );
  const mean = k.flat().reduce((a, b) => a + b, 0) / (size * size);
  return k.map((r) => r.map((v) => v - mean));
}

/** Zero crossings: a pixel is marked when two opposite neighbours have opposite signs and differ by more than `minStep`. */
export function zeroCrossings(resp: Float32Array, w: number, h: number, minStep: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const pairs: [number, number, number, number][] = [[-1, 0, 1, 0], [0, -1, 0, 1], [-1, -1, 1, 1], [-1, 1, 1, -1]];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++)
      for (const [ax, ay, bx, by] of pairs) {
        const a = resp[(y + ay) * w + x + ax], b = resp[(y + by) * w + x + bx];
        if (a * b < 0 && Math.abs(a - b) > minStep) { out[y * w + x] = 1; break; }
      }
  return out;
}

// ---------- Canny ----------

export interface CannyResult {
  edges: Uint8Array;
  magnitude: Float32Array;
  /** Pixels that survived non-maximum suppression, before thresholds. */
  thin: Uint8Array;
}

/**
 * Canny edge detector: optional Gaussian smoothing, Sobel gradient, non-maximum suppression across the gradient
 * direction (four directions), then hysteresis with two thresholds on the gradient magnitude √(gx² + gy²).
 * Strong pixels are those above `high`; weak ones above `low` are kept only if connected (8-neighbours) to a strong one.
 * The suppression rule and the ignored one-pixel border follow OpenCV.
 */
export function canny(src: Float32Array, w: number, h: number, sigma: number, low: number, high: number, border: BorderMode): CannyResult {
  const smooth = sigma > 0 ? correlate(src, w, h, gaussianKernel(sizeForSigma(sigma), sigma), border) : src;
  const gx = correlate(smooth, w, h, [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], border);
  const gy = correlate(smooth, w, h, [[-1, -2, -1], [0, 0, 0], [1, 2, 1]], border);
  const mag = new Float32Array(w * h);
  for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(gx[i], gy[i]);

  const TG22 = 0.41421356237; // tan 22.5°
  const thin = new Uint8Array(w * h);
  const state = new Uint8Array(w * h); // 0 candidate, 1 rejected, 2 edge
  state.fill(1);
  const stack: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = mag[i];
      if (m <= low) continue;
      const ax = Math.abs(gx[i]), ay = Math.abs(gy[i]);
      let keep: boolean;
      if (ay < ax * TG22) keep = m > mag[i - 1] && m >= mag[i + 1]; // gradient points sideways: compare left and right
      else if (ay > ax * (TG22 + 2)) keep = m > mag[i - w] && m >= mag[i + w]; // points up or down: compare above and below
      else {
        const s = gx[i] * gy[i] < 0 ? -1 : 1; // diagonal: which diagonal depends on the signs
        keep = m > mag[i - w - s] && m > mag[i + w + s];
      }
      if (!keep) continue;
      thin[i] = 1;
      if (m > high) { state[i] = 2; stack.push(i); } else state[i] = 0;
    }
  }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w, y = (p / w) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (state[q] === 0) { state[q] = 2; stack.push(q); }
      }
  }
  const edges = new Uint8Array(w * h);
  for (let i = 0; i < edges.length; i++) edges[i] = state[i] === 2 ? 1 : 0;
  return { edges, magnitude: mag, thin };
}

// ---------- Hough transform for lines ----------

export interface HoughLine {
  /** Distance from the origin (top-left corner) to the line, in pixels. */
  rho: number;
  /** Angle of the line's normal in degrees, 0 ≤ θ < 180. θ = 0 is a vertical line, θ = 90 a horizontal one. */
  theta: number;
  votes: number;
}

export interface HoughResult {
  accumulator: Uint32Array;
  nRho: number;
  nTheta: number;
  rhoStep: number;
  thetaStep: number;
  lines: HoughLine[];
}

/** Vote ρ = x cos θ + y sin θ for every edge pixel, then take the strongest local maxima above `threshold`. */
export function houghLines(edges: Uint8Array, w: number, h: number, thetaStep: number, rhoStep: number, threshold: number, maxLines: number): HoughResult {
  const nTheta = Math.round(180 / thetaStep);
  const maxRho = Math.ceil(Math.hypot(w, h));
  const nRho = Math.floor((2 * maxRho) / rhoStep) + 1;
  const acc = new Uint32Array(nRho * nTheta);
  const cos = new Float64Array(nTheta), sin = new Float64Array(nTheta);
  for (let t = 0; t < nTheta; t++) { cos[t] = Math.cos((t * thetaStep * Math.PI) / 180); sin[t] = Math.sin((t * thetaStep * Math.PI) / 180); }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!edges[y * w + x]) continue;
      for (let t = 0; t < nTheta; t++) {
        const r = Math.round((x * cos[t] + y * sin[t] + maxRho) / rhoStep);
        acc[r * nTheta + t]++;
      }
    }
  const peaks: { r: number; t: number; v: number }[] = [];
  for (let r = 0; r < nRho; r++)
    for (let t = 0; t < nTheta; t++) {
      const v = acc[r * nTheta + t];
      if (v < threshold) continue;
      let isMax = true;
      for (let dr = -1; dr <= 1 && isMax; dr++)
        for (let dt = -1; dt <= 1; dt++) {
          if (!dr && !dt) continue;
          const rr = r + dr;
          const tt = t + dt;
          if (rr < 0 || rr >= nRho) continue;
          const t2 = (tt + nTheta) % nTheta; // θ wraps around: (ρ, θ + 180°) is the line (−ρ, θ)
          const r2 = tt < 0 || tt >= nTheta ? nRho - 1 - rr : rr;
          const o = acc[r2 * nTheta + t2];
          if (o > v || (o === v && (dr < 0 || (dr === 0 && dt < 0)))) { isMax = false; break; }
        }
      if (isMax) peaks.push({ r, t, v });
    }
  peaks.sort((a, b) => b.v - a.v || a.r - b.r || a.t - b.t);
  const lines = peaks.slice(0, maxLines).map((p) => ({ rho: p.r * rhoStep - maxRho, theta: p.t * thetaStep, votes: p.v }));
  return { accumulator: acc, nRho, nTheta, rhoStep, thetaStep, lines };
}

/** Rasterise lines (ρ, θ) into a 0/1 image. */
export function drawLines(lines: { rho: number; theta: number }[], w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const D = Math.hypot(w, h);
  for (const { rho, theta } of lines) {
    const a = (theta * Math.PI) / 180;
    const x0 = rho * Math.cos(a), y0 = rho * Math.sin(a);
    for (let t = -D; t <= D; t += 0.5) {
      const x = Math.round(x0 - t * Math.sin(a)), y = Math.round(y0 + t * Math.cos(a));
      if (x >= 0 && x < w && y >= 0 && y < h) out[y * w + x] = 1;
    }
  }
  return out;
}

// ---------- region-based ----------

/** Grow from a seed: add neighbours whose gray level differs from the seed's by at most T. */
export function regionGrow(src: Float32Array, w: number, h: number, sx: number, sy: number, T: number, connectivity: 4 | 8): Uint8Array {
  const out = new Uint8Array(w * h);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return out;
  const seed = src[sy * w + sx];
  const nb: [number, number][] = connectivity === 8 ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] : [[0, -1], [-1, 0], [1, 0], [0, 1]];
  const stack = [sy * w + sx];
  out[sy * w + sx] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w, y = (p / w) | 0;
    for (const [dx, dy] of nb) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (!out[q] && Math.abs(src[q] - seed) <= T) { out[q] = 1; stack.push(q); }
    }
  }
  return out;
}

export interface Block { x: number; y: number; w: number; h: number }

/** Split a block into four until its gray-level range (max − min) is at most T, or it is no larger than minSize. */
export function quadSplit(src: Float32Array, w: number, h: number, T: number, minSize: number): Block[] {
  const leaves: Block[] = [];
  const visit = (x: number, y: number, bw: number, bh: number) => {
    let lo = Infinity, hi = -Infinity;
    for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) { const v = src[j * w + i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi - lo <= T || (bw <= minSize && bh <= minSize) || (bw <= 1 && bh <= 1)) { leaves.push({ x, y, w: bw, h: bh }); return; }
    const hw = Math.max(1, bw >> 1), hh = Math.max(1, bh >> 1);
    const xs: [number, number][] = bw > 1 ? [[x, hw], [x + hw, bw - hw]] : [[x, bw]];
    const ys: [number, number][] = bh > 1 ? [[y, hh], [y + hh, bh - hh]] : [[y, bh]];
    for (const [yy, hy] of ys) for (const [xx, wx] of xs) visit(xx, yy, wx, hy);
  };
  visit(0, 0, w, h);
  return leaves;
}

export interface SplitMergeResult {
  /** Region index of every pixel after merging. */
  regionMap: Int32Array;
  /** Region index of every pixel after splitting only. */
  blockMap: Int32Array;
  blocks: number;
  regions: number;
  /** Mean gray level of each pixel's region. */
  means: Float32Array;
}

/** Split into a quadtree, then merge neighbouring blocks while the merged region's range stays within T. */
export function splitAndMerge(src: Float32Array, w: number, h: number, T: number, minSize: number): SplitMergeResult {
  const leaves = quadSplit(src, w, h, T, minSize);
  const blockMap = new Int32Array(w * h);
  const lo: number[] = [], hi: number[] = [], sum: number[] = [], cnt: number[] = [];
  leaves.forEach((b, id) => {
    let l = Infinity, u = -Infinity, s = 0;
    for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) { blockMap[j * w + i] = id; const v = src[j * w + i]; s += v; if (v < l) l = v; if (v > u) u = v; }
    lo.push(l); hi.push(u); sum.push(s); cnt.push(b.w * b.h);
  });
  const parent = leaves.map((_, i) => i);
  const find = (a: number): number => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const seen = new Set<number>();
  const pairs: [number, number][] = [];
  const add = (a: number, b: number) => {
    if (a === b) return;
    const key = a < b ? a * leaves.length + b : b * leaves.length + a;
    if (!seen.has(key)) { seen.add(key); pairs.push(a < b ? [a, b] : [b, a]); }
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const id = blockMap[y * w + x];
      if (x + 1 < w) add(id, blockMap[y * w + x + 1]);
      if (y + 1 < h) add(id, blockMap[(y + 1) * w + x]);
    }
  // A pair that fails now can never pass later (merged ranges only grow), so one pass over the pairs is enough.
  for (const [a, b] of pairs) {
    const ra = find(a), rb = find(b);
    if (ra === rb) continue;
    if (Math.max(hi[ra], hi[rb]) - Math.min(lo[ra], lo[rb]) <= T) {
      parent[rb] = ra;
      lo[ra] = Math.min(lo[ra], lo[rb]); hi[ra] = Math.max(hi[ra], hi[rb]); sum[ra] += sum[rb]; cnt[ra] += cnt[rb];
    }
  }
  const regionIds = new Map<number, number>();
  const regionMap = new Int32Array(w * h);
  const means = new Float32Array(w * h);
  for (let i = 0; i < regionMap.length; i++) {
    const r = find(blockMap[i]);
    if (!regionIds.has(r)) regionIds.set(r, regionIds.size);
    regionMap[i] = regionIds.get(r)!;
    means[i] = sum[r] / cnt[r];
  }
  return { regionMap, blockMap, blocks: leaves.length, regions: regionIds.size, means };
}
