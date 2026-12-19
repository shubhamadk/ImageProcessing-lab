/**
 * Unit 1: Digital Image Fundamentals
 * - Spatial sampling (resolution reduction via block subsampling + nearest display)
 * - Intensity quantization (uniform bit-depth reduction & false contouring)
 * - Distance transforms (Euclidean, City-block D4, Chessboard D8)
 */

export function applySpatialSampling(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  factor: number,
  mode: 'subsample' | 'average' = 'subsample',
): Float64Array {
  const f = Math.max(1, Math.round(factor));
  const out = new Float64Array(width * height);
  if (f <= 1) {
    for (let i = 0; i < out.length; i++) out[i] = plane[i] ?? 0;
    return out;
  }

  for (let by = 0; by < height; by += f) {
    const h = Math.min(f, height - by);
    for (let bx = 0; bx < width; bx += f) {
      const w = Math.min(f, width - bx);
      let val = 0;
      if (mode === 'average') {
        let sum = 0;
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) {
            sum += plane[(by + dy) * width + (bx + dx)] ?? 0;
          }
        }
        val = sum / (w * h);
      } else {
        val = plane[by * width + bx] ?? 0;
      }
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          out[(by + dy) * width + (bx + dx)] = val;
        }
      }
    }
  }
  return out;
}

/**
 * Quantizes an 8-bit image to `bits` bits per pixel (2^bits gray levels),
 * clearly exposing false contouring on smooth gradients when bits <= 4.
 */
export function applyIntensityQuantization(
  plane: ArrayLike<number>,
  bits: number,
): { output: Float64Array; levels: number; stepSize: number } {
  const b = Math.max(1, Math.min(8, Math.round(bits)));
  const levels = 1 << b;
  const stepSize = 256 / levels;
  const out = new Float64Array(plane.length);

  for (let i = 0; i < plane.length; i++) {
    const v = Math.max(0, Math.min(255, plane[i] ?? 0));
    const idx = Math.min(levels - 1, Math.floor(v / stepSize));
    // Map each quantized bin evenly across [0, 255]
    out[i] = levels === 1 ? 0 : Math.round((idx / (levels - 1)) * 255);
  }

  return { output: out, levels, stepSize };
}

export type DistanceMetric = 'euclidean' | 'city-block' | 'chessboard';

/**
 * Computes exact pairwise distance between two discrete pixel coordinates.
 */
export function pixelDistance(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  metric: DistanceMetric,
): number {
  const dx = Math.abs(x1 - x2);
  const dy = Math.abs(y1 - y2);
  if (metric === 'city-block') return dx + dy;
  if (metric === 'chessboard') return Math.max(dx, dy);
  return Math.hypot(dx, dy);
}

/**
 * Computes a fast distance map from the foreground/background boundary using
 * Euclidean, City-block (D4), or Chessboard (D8) metric, scaled to [0, 255] for display.
 */
export function computeDistanceMap(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  threshold: number,
  metric: DistanceMetric,
): { output: Float64Array; maxDistance: number } {
  const n = width * height;
  const dist = new Float64Array(n);
  const INF = 1e9;

  for (let i = 0; i < n; i++) {
    dist[i] = (plane[i] ?? 0) >= threshold ? INF : 0;
  }

  const wDiag = metric === 'euclidean' ? Math.SQRT2 : metric === 'city-block' ? 2 : 1;

  // Forward pass (Chamfer distance approximation exact for D4 & D8, very close for Euclidean)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      let d = dist[idx]!;
      if (d === 0) continue;
      if (x > 0) d = Math.min(d, dist[idx - 1]! + 1);
      if (y > 0) {
        d = Math.min(d, dist[idx - width]! + 1);
        if (x > 0) d = Math.min(d, dist[idx - width - 1]! + wDiag);
        if (x < width - 1) d = Math.min(d, dist[idx - width + 1]! + wDiag);
      }
      dist[idx] = d;
    }
  }

  // Backward pass
  let maxDist = 0;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const idx = y * width + x;
      let d = dist[idx]!;
      if (x < width - 1) d = Math.min(d, dist[idx + 1]! + 1);
      if (y < height - 1) {
        d = Math.min(d, dist[idx + width]! + 1);
        if (x < width - 1) d = Math.min(d, dist[idx + width + 1]! + wDiag);
        if (x > 0) d = Math.min(d, dist[idx + width - 1]! + wDiag);
      }
      if (d >= INF / 2) d = 0;
      dist[idx] = d;
      if (d > maxDist) maxDist = d;
    }
  }

  const output = new Float64Array(n);
  const scale = maxDist > 0 ? 255 / maxDist : 0;
  for (let i = 0; i < n; i++) {
    output[i] = dist[i]! * scale;
  }

  return { output, maxDistance: maxDist };
}
