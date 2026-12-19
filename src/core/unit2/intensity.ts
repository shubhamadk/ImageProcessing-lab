import {
  clipFloatToUint8,
  extractYCbCr,
  mergeYCbCrToRgba,
  rgbaToGrayscale,
} from '../image.ts';
import type { ColorMode } from '../types.ts';

/**
 * Shared helper that runs a single-channel floating-point transform either on grayscale
 * or on the Y luminance channel of an RGBA colour image, clipping to [0, 255] only at the end.
 */
export function runSingleChannelOp(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  channels: 1 | 4,
  colorMode: ColorMode,
  allowColorLuminance: boolean,
  op: (plane: ArrayLike<number>) => Float64Array,
): { output: Uint8ClampedArray; raw: Float64Array; outChannels: 1 | 4 } {
  if (channels === 4 && allowColorLuminance && colorMode === 'luminance') {
    const { y, cb, cr } = extractYCbCr(input, width, height);
    const raw = op(y);
    const output = mergeYCbCrToRgba(raw, cb, cr, width, height, input);
    return { output, raw, outChannels: 4 };
  }

  const gray = channels === 4 ? rgbaToGrayscale(input, width, height) : input;
  const raw = op(gray);
  const output = clipFloatToUint8(raw);
  return { output, raw, outChannels: 1 };
}

export function applyPointTransform(
  plane: ArrayLike<number>,
  fn: (r: number) => number,
): Float64Array {
  const out = new Float64Array(plane.length);
  for (let i = 0; i < plane.length; i++) {
    out[i] = fn(plane[i] ?? 0);
  }
  return out;
}

export function negativeTransform(plane: ArrayLike<number>): Float64Array {
  return applyPointTransform(plane, (r) => 255 - r);
}

export function logTransform(plane: ArrayLike<number>, gain = 1): Float64Array {
  let maxVal = 0;
  for (let i = 0; i < plane.length; i++) {
    const v = plane[i] ?? 0;
    if (v > maxVal) maxVal = v;
  }
  const c = (255 / Math.log(1 + Math.max(1, maxVal))) * gain;
  return applyPointTransform(plane, (r) => c * Math.log(1 + Math.max(0, r)));
}

/**
 * Inverse log transformation: expands high-intensity values while compressing dark ones.
 * Uses s = 255 * (base^(r / 255) - 1) / (base - 1) so [0, 255] maps smoothly to [0, 255].
 */
export function inverseLogTransform(plane: ArrayLike<number>, base = 10): Float64Array {
  const effectiveBase = Math.max(1.1, base);
  const denom = effectiveBase - 1;
  return applyPointTransform(
    plane,
    (r) => 255 * ((Math.pow(effectiveBase, Math.max(0, r) / 255) - 1) / denom),
  );
}

export function gammaTransform(plane: ArrayLike<number>, gamma: number, c = 1): Float64Array {
  const g = Math.max(0.01, gamma);
  return applyPointTransform(plane, (r) => 255 * c * Math.pow(Math.max(0, r) / 255, g));
}

export function contrastStretchingTransform(
  plane: ArrayLike<number>,
  r1: number,
  s1: number,
  r2: number,
  s2: number,
): Float64Array {
  const safeR1 = Math.max(0, Math.min(254, r1));
  const safeR2 = Math.max(safeR1 + 1, Math.min(255, r2));
  return applyPointTransform(plane, (r) => {
    if (r < safeR1) {
      return safeR1 === 0 ? s1 : (s1 / safeR1) * r;
    }
    if (r <= safeR2) {
      return ((s2 - s1) / (safeR2 - safeR1)) * (r - safeR1) + s1;
    }
    return safeR2 === 255 ? s2 : ((255 - s2) / (255 - safeR2)) * (r - safeR2) + s2;
  });
}

export function thresholdTransform(plane: ArrayLike<number>, threshold: number): Float64Array {
  return applyPointTransform(plane, (r) => (r >= threshold ? 255 : 0));
}

export function intensitySlicingTransform(
  plane: ArrayLike<number>,
  low: number,
  high: number,
  highlightValue: number,
  preserveBackground: boolean,
): Float64Array {
  const minVal = Math.min(low, high);
  const maxVal = Math.max(low, high);
  return applyPointTransform(plane, (r) => {
    if (r >= minVal && r <= maxVal) {
      return highlightValue;
    }
    return preserveBackground ? r : 0;
  });
}

export function bitPlaneTransform(plane: ArrayLike<number>, bit: number): Float64Array {
  const shift = Math.max(0, Math.min(7, Math.round(bit)));
  return applyPointTransform(plane, (r) => (((Math.round(r) >> shift) & 1) === 1 ? 255 : 0));
}
