import type { BorderMode } from './types.ts';

/**
 * Maps an out-of-bounds index `idx` into `[0, size - 1]` according to `mode`.
 * Returns `-1` when `mode === 'zero'` and `idx` is outside `[0, size - 1]`.
 *
 * `reflect101` mirrors without repeating the edge pixel (OpenCV BORDER_REFLECT_101),
 * e.g. for size = 4: -1 -> 1, -2 -> 2, 4 -> 2, 5 -> 1.
 */
export function resolveBorderIndex(idx: number, size: number, mode: BorderMode): number {
  if (size <= 0) {
    return -1;
  }
  if (idx >= 0 && idx < size) {
    return idx;
  }
  if (mode === 'zero') {
    return -1;
  }
  if (size === 1) {
    return 0;
  }
  if (mode === 'replicate') {
    return idx < 0 ? 0 : size - 1;
  }
  // reflect101: period = 2 * (size - 1)
  const period = 2 * (size - 1);
  let m = idx % period;
  if (m < 0) {
    m += period;
  }
  return m < size ? m : period - m;
}

/**
 * Reads a pixel value from a single-channel buffer using the given border mode.
 */
export function sampleWithBorder(
  data: ArrayLike<number>,
  width: number,
  height: number,
  x: number,
  y: number,
  mode: BorderMode = 'reflect101',
): number {
  const rx = resolveBorderIndex(x, width, mode);
  const ry = resolveBorderIndex(y, height, mode);
  if (rx < 0 || ry < 0) {
    return 0;
  }
  return data[ry * width + rx] ?? 0;
}
