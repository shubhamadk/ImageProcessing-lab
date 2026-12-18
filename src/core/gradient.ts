/** Gradient filters. Kernels are applied by correlation; the sign of a component does not change the magnitude. */
import { correlate } from './filter';
import { samplePixel, type BorderMode } from './image';

export const prewittKernels = {
  gx: [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]],
  gy: [[-1, -1, -1], [0, 0, 0], [1, 1, 1]],
};
export const sobelKernels = {
  gx: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]],
  gy: [[-1, -2, -1], [0, 0, 0], [1, 2, 1]],
};
/** Roberts cross kernels (2 × 2): gx = f(x, y) − f(x + 1, y + 1), gy = f(x + 1, y) − f(x, y + 1). */
export const robertsKernels = { gx: [[1, 0], [0, -1]], gy: [[0, 1], [-1, 0]] };

export type Combine = 'magnitude' | 'sum-abs';
export type Direction = 'both' | 'gx' | 'gy';

export function combineGradient(gx: Float32Array, gy: Float32Array, combine: Combine, direction: Direction): Float32Array {
  if (direction === 'gx') return gx;
  if (direction === 'gy') return gy;
  const out = new Float32Array(gx.length);
  for (let i = 0; i < out.length; i++) out[i] = combine === 'magnitude' ? Math.hypot(gx[i], gy[i]) : Math.abs(gx[i]) + Math.abs(gy[i]);
  return out;
}

export function gradient3x3(src: Float32Array, w: number, h: number, k: { gx: number[][]; gy: number[][] }, border: BorderMode, combine: Combine, direction: Direction) {
  return combineGradient(correlate(src, w, h, k.gx, border), correlate(src, w, h, k.gy, border), combine, direction);
}

export function robertsPair(src: Float32Array, w: number, h: number, border: BorderMode): { gx: Float32Array; gy: Float32Array } {
  const img = { width: w, height: h, data: src };
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = src[y * w + x];
      const b = samplePixel(img, x + 1, y, border);
      const c = samplePixel(img, x, y + 1, border);
      const d = samplePixel(img, x + 1, y + 1, border);
      gx[y * w + x] = a - d;
      gy[y * w + x] = b - c;
    }
  return { gx, gy };
}
