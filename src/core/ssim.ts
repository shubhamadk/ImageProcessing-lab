/**
 * Structural similarity (Wang et al. 2004) with an 11 × 11 Gaussian window, σ = 1.5, averaged over positions where the
 * window fits entirely inside the image. Matches scikit-image with gaussian_weights=True, sigma=1.5, use_sample_covariance=False.
 */
function windowTaps(size: number, sigma: number): Float64Array {
  const c = size >> 1;
  const t = new Float64Array(size);
  let s = 0;
  for (let i = 0; i < size; i++) {
    t[i] = Math.exp(-((i - c) ** 2) / (2 * sigma * sigma));
    s += t[i];
  }
  return t.map((v) => v / s);
}

/** Separable "valid" filtering: output is (w − k + 1) × (h − k + 1). */
function filterValid(src: Float64Array, w: number, h: number, taps: Float64Array): { data: Float64Array; w: number; h: number } {
  const k = taps.length;
  const ow = w - k + 1;
  const oh = h - k + 1;
  const tmp = new Float64Array(ow * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < ow; x++) {
      let s = 0;
      for (let i = 0; i < k; i++) s += taps[i] * src[y * w + x + i];
      tmp[y * ow + x] = s;
    }
  const out = new Float64Array(ow * oh);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      let s = 0;
      for (let i = 0; i < k; i++) s += taps[i] * tmp[(y + i) * ow + x];
      out[y * ow + x] = s;
    }
  return { data: out, w: ow, h: oh };
}

export function ssim(a: ArrayLike<number>, b: ArrayLike<number>, w: number, h: number, peak = 255): number {
  let size = Math.min(11, Math.min(w, h));
  if (size % 2 === 0) size--;
  const taps = windowTaps(size, 1.5);
  const x = Float64Array.from(a as ArrayLike<number> as number[]);
  const y = Float64Array.from(b as ArrayLike<number> as number[]);
  const xx = x.map((v) => v * v);
  const yy = y.map((v) => v * v);
  const xy = x.map((v, i) => v * y[i]);
  const mx = filterValid(x, w, h, taps);
  const my = filterValid(y, w, h, taps).data;
  const mxx = filterValid(xx, w, h, taps).data;
  const myy = filterValid(yy, w, h, taps).data;
  const mxy = filterValid(xy, w, h, taps).data;
  const C1 = (0.01 * peak) ** 2;
  const C2 = (0.03 * peak) ** 2;
  let total = 0;
  const n = mx.data.length;
  for (let i = 0; i < n; i++) {
    const ux = mx.data[i];
    const uy = my[i];
    const vx = mxx[i] - ux * ux;
    const vy = myy[i] - uy * uy;
    const vxy = mxy[i] - ux * uy;
    total += ((2 * ux * uy + C1) * (2 * vxy + C2)) / ((ux * ux + uy * uy + C1) * (vx + vy + C2));
  }
  return total / n;
}
