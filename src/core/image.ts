import type { GrayImage, RgbaImage } from './types.ts';

/**
 * Converts an RGBA buffer to 8-bit grayscale using ITU-R BT.601 weights:
 * Y = round(0.299 * R + 0.587 * G + 0.114 * B)
 */
export function rgbaToGrayscale(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const count = width * height;
  const gray = new Uint8ClampedArray(count);
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * Extracts exact floating-point BT.601 luminance Y in [0, 255] along with Cb and Cr
 * for colour-preserving luminance enhancement.
 */
export function extractYCbCr(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): { y: Float64Array; cb: Float64Array; cr: Float64Array } {
  const count = width * height;
  const y = new Float64Array(count);
  const cb = new Float64Array(count);
  const cr = new Float64Array(count);

  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    y[i] = luma;
    cb[i] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    cr[i] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  }

  return { y, cb, cr };
}

/**
 * Reconstructs an RGBA buffer from processed luminance `y` and original chroma `(cb, cr)`,
 * clipping R, G, B to [0, 255] only at the end.
 */
export function mergeYCbCrToRgba(
  y: ArrayLike<number>,
  cb: ArrayLike<number>,
  cr: ArrayLike<number>,
  width: number,
  height: number,
  alphaSource?: Uint8ClampedArray,
): Uint8ClampedArray {
  const count = width * height;
  const out = new Uint8ClampedArray(count * 4);

  for (let i = 0; i < count; i++) {
    const luma = y[i] ?? 0;
    const cbShift = (cb[i] ?? 128) - 128;
    const crShift = (cr[i] ?? 128) - 128;

    const r = Math.round(luma + 1.402 * crShift);
    const g = Math.round(luma - 0.344136 * cbShift - 0.714136 * crShift);
    const b = Math.round(luma + 1.772 * cbShift);

    const offset = i * 4;
    out[offset] = clampByte(r);
    out[offset + 1] = clampByte(g);
    out[offset + 2] = clampByte(b);
    out[offset + 3] = alphaSource ? (alphaSource[offset + 3] ?? 255) : 255;
  }

  return out;
}

/**
 * Expands a single-channel 0-255 buffer into an opaque RGBA buffer for canvas rendering.
 */
export function grayToRgba(gray: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const count = width * height;
  const rgba = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const v = clampByte(Math.round(gray[i] ?? 0));
    const offset = i * 4;
    rgba[offset] = v;
    rgba[offset + 1] = v;
    rgba[offset + 2] = v;
    rgba[offset + 3] = 255;
  }
  return rgba;
}

/**
 * Clips a floating-point array to 8-bit unsigned integer values [0, 255] at the end of processing.
 */
export function clipFloatToUint8(raw: ArrayLike<number>): Uint8ClampedArray {
  const out = new Uint8ClampedArray(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = clampByte(Math.round(raw[i] ?? 0));
  }
  return out;
}

export function clampByte(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  if (value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return value;
}

/**
 * Checks whether an RGBA image has any pixel with R !== G or G !== B.
 */
export function detectIsColor(rgba: Uint8ClampedArray): boolean {
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    if (r !== g || g !== b) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a 256-bin histogram from a single-channel 0-255 image.
 */
export function computeHistogram256(gray: ArrayLike<number>): Uint32Array {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    const v = clampByte(Math.round(gray[i] ?? 0));
    hist[v] = (hist[v] ?? 0) + 1;
  }
  return hist;
}

/**
 * Computes target dimensions constrained to at most `maxSide` on the longest side,
 * preserving aspect ratio.
 */
export function computeConstrainedDimensions(
  width: number,
  height: number,
  maxSide = 1024,
): { width: number; height: number; resized: boolean } {
  if (width <= 0 || height <= 0) {
    throw new Error('Image dimensions must be positive.');
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width, height, resized: false };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    resized: true,
  };
}

export function makeGrayImage(width: number, height: number, data: Uint8ClampedArray): GrayImage {
  return { width, height, data };
}

export function makeRgbaImage(width: number, height: number, data: Uint8ClampedArray): RgbaImage {
  return { width, height, data };
}
