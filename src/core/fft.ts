/** Radix-2 FFT, 2-D transforms, padding and spectrum display. Sizes must be powers of two. */

export const isPow2 = (n: number): boolean => n > 0 && (n & (n - 1)) === 0;
export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place 1-D transform. The inverse divides by n, so ifft(fft(x)) = x. */
export function fft1d(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (!isPow2(n)) throw new Error('FFT length must be a power of two');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  // twiddle factors e^{∓2πik/n}, computed directly so errors do not build up
  const half = n >> 1;
  const cos = new Float64Array(half);
  const sin = new Float64Array(half);
  const sign = inverse ? 1 : -1;
  for (let k = 0; k < half; k++) {
    cos[k] = Math.cos((2 * Math.PI * k) / n);
    sin[k] = sign * Math.sin((2 * Math.PI * k) / n);
  }
  for (let len = 2; len <= n; len <<= 1) {
    const step = n / len;
    const h = len >> 1;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < h; k++) {
        const wr = cos[k * step];
        const wi = sin[k * step];
        const a = i + k;
        const b = a + h;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/** 2-D transform of a W × H array (row-major), in place: rows first, then columns. */
export function fft2(re: Float64Array, im: Float64Array, W: number, H: number, inverse = false): void {
  const rr = new Float64Array(W), ri = new Float64Array(W);
  for (let y = 0; y < H; y++) {
    rr.set(re.subarray(y * W, (y + 1) * W));
    ri.set(im.subarray(y * W, (y + 1) * W));
    fft1d(rr, ri, inverse);
    re.set(rr, y * W);
    im.set(ri, y * W);
  }
  const cr = new Float64Array(H), ci = new Float64Array(H);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) { cr[y] = re[y * W + x]; ci[y] = im[y * W + x]; }
    fft1d(cr, ci, inverse);
    for (let y = 0; y < H; y++) { re[y * W + x] = cr[y]; im[y * W + x] = ci[y]; }
  }
}

export type PadMode = 'zero' | 'replicate';

/** Copy a w × h image into the top-left of a W × H array, filling the rest by the pad mode. */
export function padImage(src: ArrayLike<number>, w: number, h: number, W: number, H: number, mode: PadMode = 'zero'): Float64Array {
  const out = new Float64Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x < w && y < h) out[y * W + x] = src[y * w + x];
      else if (mode === 'replicate') out[y * W + x] = src[Math.min(y, h - 1) * w + Math.min(x, w - 1)];
    }
  return out;
}

export function cropImage(src: ArrayLike<number>, W: number, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = src[y * W + x];
  return out;
}

/** Signed frequency index of bin k in a length-n transform: 0 … n/2 − 1, then −n/2 … −1. */
export const signedFreq = (k: number, n: number): number => (k < n / 2 ? k : k - n);

/** Move the zero frequency to the centre of the array. */
export function fftShift(a: ArrayLike<number>, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) out[((y + (H >> 1)) % H) * W + ((x + (W >> 1)) % W)] = a[y * W + x];
  return out;
}

export interface Spectrum {
  W: number;
  H: number;
  /** Centred log magnitude, log(1 + |F|). */
  logMagnitude: Float32Array;
  /** Centred phase in radians. */
  phase: Float32Array;
  re: Float64Array;
  im: Float64Array;
}

/** DFT of the image padded with zeros to the next powers of two. */
export function spectrumOf(src: ArrayLike<number>, w: number, h: number): Spectrum {
  const W = nextPow2(w);
  const H = nextPow2(h);
  const re = padImage(src, w, h, W, H, 'zero');
  const im = new Float64Array(W * H);
  fft2(re, im, W, H);
  const mag = new Float32Array(W * H);
  const ph = new Float32Array(W * H);
  for (let i = 0; i < mag.length; i++) {
    mag[i] = Math.log(1 + Math.hypot(re[i], im[i]));
    ph[i] = Math.atan2(im[i], re[i]);
  }
  return { W, H, logMagnitude: fftShift(mag, W, H), phase: fftShift(ph, W, H), re, im };
}

/** Real transfer function of the signed frequency offsets (u, v), on a P × Q padded spectrum. */
export type Transfer = (u: number, v: number, P: number, Q: number) => number;

/**
 * Filter in the frequency domain: pad with zeros to powers of two at least twice the image size (to avoid wraparound),
 * multiply the DFT by a real transfer function, invert, and crop. Returns the unclipped result.
 */
export function filterFrequency(src: ArrayLike<number>, w: number, h: number, transfer: Transfer): { image: Float32Array; P: number; Q: number } {
  const P = nextPow2(2 * w);
  const Q = nextPow2(2 * h);
  const re = padImage(src, w, h, P, Q, 'zero');
  const im = new Float64Array(P * Q);
  fft2(re, im, P, Q);
  for (let y = 0; y < Q; y++) {
    const v = signedFreq(y, Q);
    for (let x = 0; x < P; x++) {
      const H = transfer(signedFreq(x, P), v, P, Q);
      const i = y * P + x;
      re[i] *= H;
      im[i] *= H;
    }
  }
  fft2(re, im, P, Q, true);
  return { image: cropImage(re, P, w, h), P, Q };
}

/** Distance from the origin of the (signed) frequency plane, in spectrum pixels. */
export const radius = (u: number, v: number): number => Math.hypot(u, v);
