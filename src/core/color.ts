/** Colour support: detecting colour and processing only the luminance. */

/** True when the picture has noticeable colour (some pixel's channels differ by more than 4 levels). */
export function hasColor(rgba: Uint8ClampedArray): boolean {
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    if (Math.abs(r - g) > 4 || Math.abs(g - b) > 4 || Math.abs(r - b) > 4) return true;
  }
  return false;
}

/**
 * Apply a luminance change to a colour picture. Because 0.299 + 0.587 + 0.114 = 1, adding ΔY = Y' − Y to R, G and B
 * gives a picture whose luminance is exactly Y' and whose colour differences (R − Y, B − Y) are unchanged.
 */
export function applyLuminance(rgba: Uint8ClampedArray, before: Float32Array, after: Float32Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < before.length; i++) {
    const d = after[i] - before[i];
    const j = i * 4;
    out[j] = Math.round(rgba[j] + d);
    out[j + 1] = Math.round(rgba[j + 1] + d);
    out[j + 2] = Math.round(rgba[j + 2] + d);
    out[j + 3] = 255;
  }
  return out;
}
