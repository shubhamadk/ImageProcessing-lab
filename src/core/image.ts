/** Basic image types, border handling and colour conversion. No DOM, no React. */

export interface GrayImage {
  width: number;
  height: number;
  /** Row-major, one float per pixel. Nominal range 0–255, but intermediate results may leave it. */
  data: Float32Array;
}

export interface LoadedImage {
  name: string;
  source: 'sample' | 'upload';
  /** Working size, after any resize. */
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  resized: boolean;
  /** True when the picture has noticeable colour (it is converted to gray for processing). */
  isColor: boolean;
  rgba: Uint8ClampedArray;
  gray: GrayImage;
}

export type BorderMode = 'reflect101' | 'zero' | 'replicate';

export const borderLabels: Record<BorderMode, string> = {
  reflect101: 'Reflect (edge pixel not repeated)',
  zero: 'Zero padding',
  replicate: 'Replicate edge',
};

/**
 * Reflect an index into [0, n) without repeating the edge pixel (OpenCV REFLECT_101).
 * For n = 5: … 2 1 | 0 1 2 3 4 | 3 2 1 …
 */
export function reflect101(i: number, n: number): number {
  if (n === 1) return 0;
  const period = 2 * (n - 1);
  const m = ((i % period) + period) % period;
  return m < n ? m : period - m;
}

/** Index of the source pixel for position i under a border mode, or -1 when the pixel is zero padding. */
export function resolveIndex(i: number, n: number, mode: BorderMode): number {
  if (i >= 0 && i < n) return i;
  switch (mode) {
    case 'reflect101':
      return reflect101(i, n);
    case 'replicate':
      return i < 0 ? 0 : n - 1;
    case 'zero':
      return -1;
  }
}

/** Pixel value at (x, y) with the border rule applied. x is the column, y is the row. */
export function samplePixel(img: GrayImage, x: number, y: number, mode: BorderMode): number {
  const xi = resolveIndex(x, img.width, mode);
  const yi = resolveIndex(y, img.height, mode);
  if (xi < 0 || yi < 0) return 0;
  return img.data[yi * img.width + xi];
}

/** Y = 0.299 R + 0.587 G + 0.114 B, kept as floats (no rounding). */
export function rgbaToGray(rgba: Uint8ClampedArray, width: number, height: number): GrayImage {
  const data = new Float32Array(width * height);
  for (let i = 0; i < data.length; i++) {
    const j = i * 4;
    data[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
  }
  return { width, height, data };
}

/** Build a GrayImage from rows of numbers. Handy for tests and matrix mode. */
export function fromRows(rows: number[][]): GrayImage {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const data = new Float32Array(width * height);
  rows.forEach((r, y) => {
    if (r.length !== width) throw new Error('All rows must have the same length');
    r.forEach((v, x) => (data[y * width + x] = v));
  });
  return { width, height, data };
}

export function toRows(img: GrayImage): number[][] {
  const rows: number[][] = [];
  for (let y = 0; y < img.height; y++) rows.push(Array.from(img.data.subarray(y * img.width, (y + 1) * img.width)));
  return rows;
}
