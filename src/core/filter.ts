/** Neighbourhood operations on float images: kernels and window (order-statistic) filters. */
import { resolveIndex, type BorderMode } from './image';

/** For each position i and kernel offset k, the source index (or -1 for zero padding). */
function axisTable(n: number, size: number, anchor: number, mode: BorderMode): Int32Array {
  const t = new Int32Array(n * size);
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) t[i * size + k] = resolveIndex(i + k - anchor, n, mode);
  return t;
}

function assertOdd(kernel: number[][]): void {
  if (kernel.length % 2 === 0 || kernel[0].length % 2 === 0) throw new Error('Kernel sides must be odd');
}

/**
 * Correlation: g(x, y) = Σ k(i, j) · f(x + j − a, y + i − b). The kernel is NOT flipped.
 * Sums are accumulated in double precision and stored as floats; nothing is rounded or clipped.
 */
export function correlate(src: Float32Array, w: number, h: number, kernel: number[][], border: BorderMode): Float32Array {
  assertOdd(kernel);
  const kh = kernel.length;
  const kw = kernel[0].length;
  const xt = axisTable(w, kw, kw >> 1, border);
  const yt = axisTable(h, kh, kh >> 1, border);
  const flat = Float64Array.from(kernel.flat());
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let ky = 0; ky < kh; ky++) {
        const yi = yt[y * kh + ky];
        if (yi < 0) continue;
        const base = yi * w;
        for (let kx = 0; kx < kw; kx++) {
          const xi = xt[x * kw + kx];
          if (xi < 0) continue;
          s += flat[ky * kw + kx] * src[base + xi];
        }
      }
      out[y * w + x] = s;
    }
  }
  return out;
}

/** Rotate a kernel by 180 degrees. */
export function flipKernel(kernel: number[][]): number[][] {
  return kernel.map((r) => [...r].reverse()).reverse();
}

/** Convolution: correlation with the kernel rotated by 180 degrees. */
export function convolve(src: Float32Array, w: number, h: number, kernel: number[][], border: BorderMode): Float32Array {
  return correlate(src, w, h, flipKernel(kernel), border);
}

/** size × size averaging kernel. */
export function boxKernel(size: number): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(1 / (size * size)));
}

/** Sampled Gaussian h(x, y) = exp(-(x² + y²) / 2σ²), normalised to sum 1. */
export function gaussianKernel(size: number, sigma: number): number[][] {
  const c = size >> 1;
  const k = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => Math.exp(-((i - c) ** 2 + (j - c) ** 2) / (2 * sigma * sigma))),
  );
  const sum = k.flat().reduce((a, b) => a + b, 0);
  return k.map((r) => r.map((v) => v / sum));
}

/** Kernel side that covers ±3σ, always odd. */
export function sizeForSigma(sigma: number): number {
  return 2 * Math.ceil(3 * sigma) + 1;
}

function insertionSort(a: Float32Array): void {
  for (let i = 1; i < a.length; i++) {
    const v = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > v) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = v;
  }
}

/**
 * Apply `reduce` to the size × size window around every pixel. When `sort` is true the window is sorted ascending first.
 * Positions outside the image follow the border mode (zero padding contributes zeros).
 */
export function windowFilter(
  src: Float32Array,
  w: number,
  h: number,
  size: number,
  border: BorderMode,
  reduce: (win: Float32Array) => number,
  sort = false,
): Float32Array {
  if (size % 2 === 0) throw new Error('Window size must be odd');
  const xt = axisTable(w, size, size >> 1, border);
  const yt = axisTable(h, size, size >> 1, border);
  const win = new Float32Array(size * size);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let ky = 0; ky < size; ky++) {
        const yi = yt[y * size + ky];
        for (let kx = 0; kx < size; kx++) {
          const xi = xt[x * size + kx];
          win[n++] = yi < 0 || xi < 0 ? 0 : src[yi * w + xi];
        }
      }
      if (sort) insertionSort(win);
      out[y * w + x] = reduce(win);
    }
  }
  return out;
}

export const reduceMedian = (win: Float32Array): number => win[win.length >> 1];
export const reduceMin = (win: Float32Array): number => {
  let m = win[0];
  for (let i = 1; i < win.length; i++) if (win[i] < m) m = win[i];
  return m;
};
export const reduceMax = (win: Float32Array): number => {
  let m = win[0];
  for (let i = 1; i < win.length; i++) if (win[i] > m) m = win[i];
  return m;
};
