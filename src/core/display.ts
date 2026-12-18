/** Turning float results into bytes for the screen. Computation stays in floats; this is the only place values are clipped. */

export type DisplayMode = 'clip' | 'minmax' | 'abs-minmax' | 'signed-gray';

export function toBytes(data: Float32Array, mode: DisplayMode): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  if (mode === 'clip') {
    for (let i = 0; i < data.length; i++) out[i] = Math.round(data[i]); // clamps to 0–255; NaN becomes 0
    return out;
  }
  if (mode === 'minmax') {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < data.length; i++) {
      if (data[i] < lo) lo = data[i];
      if (data[i] > hi) hi = data[i];
    }
    const range = hi - lo;
    if (range > 0) for (let i = 0; i < data.length; i++) out[i] = Math.round(((data[i] - lo) / range) * 255);
    return out;
  }
  let maxAbs = 0;
  for (let i = 0; i < data.length; i++) maxAbs = Math.max(maxAbs, Math.abs(data[i]));
  if (maxAbs === 0) {
    if (mode === 'signed-gray') out.fill(128);
    return out;
  }
  for (let i = 0; i < data.length; i++) {
    out[i] =
      mode === 'abs-minmax'
        ? Math.round((Math.abs(data[i]) / maxAbs) * 255)
        : Math.round(128 + (data[i] / maxAbs) * 127);
  }
  return out;
}

export function displayNote(mode: DisplayMode): string {
  switch (mode) {
    case 'clip':
      return 'Values are rounded and clipped to 0–255 for display.';
    case 'minmax':
      return 'Scaled for display: the smallest value is black and the largest is white.';
    case 'abs-minmax':
      return 'Absolute values, scaled so the largest is white.';
    case 'signed-gray':
      return 'Signed values: zero is mid grey, and the largest magnitude reaches black or white.';
  }
}

export function grayBytesToRgba(bytes: Uint8ClampedArray): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(bytes.length * 4);
  for (let i = 0; i < bytes.length; i++) {
    const j = i * 4;
    rgba[j] = rgba[j + 1] = rgba[j + 2] = bytes[i];
    rgba[j + 3] = 255;
  }
  return rgba;
}

export function absDifference(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = Math.abs(a[i] - b[i]);
  return out;
}
