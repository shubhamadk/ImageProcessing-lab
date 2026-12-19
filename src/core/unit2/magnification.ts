import { clampByte, extractYCbCr, mergeYCbCrToRgba, rgbaToGrayscale } from '../image.ts';
import type { ColorMode } from '../types.ts';

function magnifyPlaneReplication(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  scale: number,
): { data: Float64Array; outWidth: number; outHeight: number } {
  const outWidth = width * scale;
  const outHeight = height * scale;
  const data = new Float64Array(outWidth * outHeight);

  for (let oy = 0; oy < outHeight; oy++) {
    const sy = Math.min(height - 1, Math.floor(oy / scale));
    for (let ox = 0; ox < outWidth; ox++) {
      const sx = Math.min(width - 1, Math.floor(ox / scale));
      data[oy * outWidth + ox] = plane[sy * width + sx] ?? 0;
    }
  }

  return { data, outWidth, outHeight };
}

function magnifyPlaneBilinear(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  scale: number,
): { data: Float64Array; outWidth: number; outHeight: number } {
  const outWidth = width * scale;
  const outHeight = height * scale;
  const data = new Float64Array(outWidth * outHeight);

  for (let oy = 0; oy < outHeight; oy++) {
    const gy = outHeight > 1 ? (oy / (outHeight - 1)) * (height - 1) : 0;
    const y0 = Math.floor(gy);
    const y1 = Math.min(height - 1, y0 + 1);
    const wy = gy - y0;

    for (let ox = 0; ox < outWidth; ox++) {
      const gx = outWidth > 1 ? (ox / (outWidth - 1)) * (width - 1) : 0;
      const x0 = Math.floor(gx);
      const x1 = Math.min(width - 1, x0 + 1);
      const wx = gx - x0;

      const v00 = plane[y0 * width + x0] ?? 0;
      const v10 = plane[y0 * width + x1] ?? 0;
      const v01 = plane[y1 * width + x0] ?? 0;
      const v11 = plane[y1 * width + x1] ?? 0;

      const top = v00 * (1 - wx) + v10 * wx;
      const bottom = v01 * (1 - wx) + v11 * wx;
      data[oy * outWidth + ox] = top * (1 - wy) + bottom * wy;
    }
  }

  return { data, outWidth, outHeight };
}

export function magnifyImage(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  channels: 1 | 4,
  colorMode: ColorMode,
  scale: number,
  method: 'replication' | 'bilinear',
): { output: Uint8ClampedArray; width: number; height: number; channels: 1 | 4; raw: Float64Array } {
  const s = Math.max(2, Math.min(4, Math.round(scale)));
  const fn = method === 'replication' ? magnifyPlaneReplication : magnifyPlaneBilinear;

  if (channels === 4 && colorMode === 'luminance') {
    const { y, cb, cr } = extractYCbCr(input, width, height);
    const yMag = fn(y, width, height, s);
    const cbMag = fn(cb, width, height, s);
    const crMag = fn(cr, width, height, s);
    const output = mergeYCbCrToRgba(yMag.data, cbMag.data, crMag.data, yMag.outWidth, yMag.outHeight);
    return {
      output,
      width: yMag.outWidth,
      height: yMag.outHeight,
      channels: 4,
      raw: yMag.data,
    };
  }

  const gray = channels === 4 ? rgbaToGrayscale(input, width, height) : input;
  const mag = fn(gray, width, height, s);
  const output = new Uint8ClampedArray(mag.data.length);
  for (let i = 0; i < mag.data.length; i++) {
    output[i] = clampByte(Math.round(mag.data[i] ?? 0));
  }
  return {
    output,
    width: mag.outWidth,
    height: mag.outHeight,
    channels: 1,
    raw: mag.data,
  };
}
