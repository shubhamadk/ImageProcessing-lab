/** Orthonormal DCT, Haar and Walsh–Hadamard transforms, in 1-D and 2-D, for power-of-two sizes. */
import { fft1d, isPow2 } from './fft';

export type TransformKind = 'dct' | 'haar' | 'hadamard';

/** DCT-II with orthonormal scaling (matches scipy.fft.dct(x, norm="ortho")). Uses one FFT of the same length. */
export function dct1d(x: Float64Array): Float64Array {
  const N = x.length;
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let n = 0; n < N / 2; n++) { re[n] = x[2 * n]; re[N - 1 - n] = x[2 * n + 1]; }
  if (N === 1) return Float64Array.from(x);
  fft1d(re, im, false);
  const out = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const a = (-Math.PI * k) / (2 * N);
    const c = 2 * (re[k] * Math.cos(a) - im[k] * Math.sin(a));
    out[k] = c * (k === 0 ? Math.sqrt(1 / (4 * N)) : Math.sqrt(1 / (2 * N)));
  }
  return out;
}

export function idct1d(X: Float64Array): Float64Array {
  const N = X.length;
  if (N === 1) return Float64Array.from(X);
  const u = new Float64Array(N);
  for (let k = 0; k < N; k++) u[k] = X[k] * (k === 0 ? Math.sqrt(4 * N) : Math.sqrt(2 * N));
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const a = (Math.PI * k) / (2 * N);
    const x1 = u[k];
    const x2 = k === 0 ? 0 : u[N - k];
    // V[k] = (u[k] − i u[N−k]) e^{iπk/2N} / 2
    re[k] = 0.5 * (x1 * Math.cos(a) + x2 * Math.sin(a));
    im[k] = 0.5 * (x1 * Math.sin(a) - x2 * Math.cos(a));
  }
  fft1d(re, im, true);
  const out = new Float64Array(N);
  for (let n = 0; n < N / 2; n++) { out[2 * n] = re[n]; out[2 * n + 1] = re[N - 1 - n]; }
  return out;
}

/** Full-depth orthonormal Haar transform: repeated pairwise (sum, difference) / √2 on the low half. */
export function haar1d(x: Float64Array, inverse = false): Float64Array {
  const N = x.length;
  const a = Float64Array.from(x);
  const t = new Float64Array(N);
  const s = Math.SQRT1_2;
  if (!inverse) {
    for (let len = N; len > 1; len >>= 1) {
      for (let i = 0; i < len / 2; i++) { t[i] = (a[2 * i] + a[2 * i + 1]) * s; t[len / 2 + i] = (a[2 * i] - a[2 * i + 1]) * s; }
      a.set(t.subarray(0, len));
    }
  } else {
    for (let len = 2; len <= N; len <<= 1) {
      for (let i = 0; i < len / 2; i++) { t[2 * i] = (a[i] + a[len / 2 + i]) * s; t[2 * i + 1] = (a[i] - a[len / 2 + i]) * s; }
      a.set(t.subarray(0, len));
    }
  }
  return a;
}

/** Walsh–Hadamard transform in natural order, scaled by 1/√N. It is its own inverse. */
export function hadamard1d(x: Float64Array): Float64Array {
  const N = x.length;
  const a = Float64Array.from(x);
  for (let h = 1; h < N; h <<= 1)
    for (let i = 0; i < N; i += h << 1)
      for (let j = i; j < i + h; j++) { const u = a[j], v = a[j + h]; a[j] = u + v; a[j + h] = u - v; }
  const s = 1 / Math.sqrt(N);
  for (let i = 0; i < N; i++) a[i] *= s;
  return a;
}

function apply1d(kind: TransformKind, v: Float64Array, inverse: boolean): Float64Array {
  switch (kind) {
    case 'dct': return inverse ? idct1d(v) : dct1d(v);
    case 'haar': return haar1d(v, inverse);
    case 'hadamard': return hadamard1d(v);
  }
}

/** Separable 2-D transform of a W × H array (both powers of two): rows, then columns. */
export function transform2d(data: Float64Array, W: number, H: number, kind: TransformKind, inverse = false): Float64Array {
  if (!isPow2(W) || !isPow2(H)) throw new Error('Sizes must be powers of two');
  const out = Float64Array.from(data);
  const row = new Float64Array(W);
  const apply = (n: number, get: (i: number) => number, set: (i: number, v: number) => void, buf: Float64Array) => {
    for (let i = 0; i < n; i++) buf[i] = get(i);
    const r = apply1d(kind, buf, inverse);
    for (let i = 0; i < n; i++) set(i, r[i]);
  };
  for (let y = 0; y < H; y++) apply(W, (i) => out[y * W + i], (i, v) => (out[y * W + i] = v), row);
  const col = new Float64Array(H);
  for (let x = 0; x < W; x++) apply(H, (i) => out[i * W + x], (i, v) => (out[i * W + x] = v), col);
  return out;
}

/** Zero all but the `keep` largest-magnitude coefficients. Returns the count actually kept. */
export function keepLargest(coeffs: Float64Array, keep: number): number {
  const n = coeffs.length;
  const k = Math.max(1, Math.min(n, Math.round(keep)));
  if (k >= n) return n;
  const mags = Float64Array.from(coeffs, Math.abs).sort();
  const threshold = mags[n - k];
  let kept = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(coeffs[i]) >= threshold && kept < k) kept++;
    else coeffs[i] = 0;
  }
  return kept;
}

import { cropImage, nextPow2, padImage } from './fft';

/**
 * Rebuild an image from the largest `percent` of its transform coefficients.
 * The image is padded to powers of two by repeating its edge pixels, transformed, thinned, inverted and cropped.
 */
export function compressImage(src: ArrayLike<number>, w: number, h: number, kind: TransformKind, percent: number) {
  const W = nextPow2(w);
  const H = nextPow2(h);
  const coeffs = transform2d(padImage(src, w, h, W, H, 'replicate'), W, H, kind);
  const total = coeffs.length;
  const kept = keepLargest(coeffs, (total * percent) / 100);
  const image = cropImage(transform2d(coeffs, W, H, kind, true), W, w, h);
  return { image, W, H, kept, total };
}
