/** Magnification by an integer factor. */

/** Pixel replication: each output pixel copies the input pixel it falls inside. */
export function replicate(src: Float32Array, w: number, h: number, f: number): Float32Array {
  const W = w * f;
  const out = new Float32Array(W * h * f);
  for (let y = 0; y < h * f; y++) {
    const sy = Math.floor(y / f);
    for (let x = 0; x < W; x++) out[y * W + x] = src[sy * w + Math.floor(x / f)];
  }
  return out;
}

/**
 * Bilinear interpolation with corner-aligned sampling: output pixel (x, y) reads the input at (x / f, y / f).
 * Original pixels land on multiples of f; the last row and column repeat the last input row and column.
 */
export function bilinear(src: Float32Array, w: number, h: number, f: number): Float32Array {
  const W = w * f;
  const H = h * f;
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = y / f;
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, h - 1);
    const fy = sy - y0;
    for (let x = 0; x < W; x++) {
      const sx = x / f;
      const x0 = Math.floor(sx);
      const x1 = Math.min(x0 + 1, w - 1);
      const fx = sx - x0;
      const top = src[y0 * w + x0] * (1 - fx) + src[y0 * w + x1] * fx;
      const bottom = src[y1 * w + x0] * (1 - fx) + src[y1 * w + x1] * fx;
      out[y * W + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return out;
}

/** Nearest-neighbour resize to an exact size, used only to line up the input with a larger result for comparison. */
export function resizeNearest(src: Float32Array, w: number, h: number, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / H));
    for (let x = 0; x < W; x++) out[y * W + x] = src[sy * w + Math.min(w - 1, Math.floor((x * w) / W))];
  }
  return out;
}

/** Crop a centred window of size cw × ch. */
export function centreCrop(src: Float32Array, w: number, h: number, cw: number, ch: number): Float32Array {
  const x0 = Math.max(0, (w - cw) >> 1);
  const y0 = Math.max(0, (h - ch) >> 1);
  const out = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) out[y * cw + x] = src[(y0 + y) * w + x0 + x];
  return out;
}
