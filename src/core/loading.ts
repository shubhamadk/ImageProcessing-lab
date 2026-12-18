/** Rules for accepting uploads. Pure functions so they can be tested without a browser. */

export const MAX_SIDE = 1024;
export const MAX_FILE_BYTES = 40 * 1024 * 1024;
export const MAX_DECODED_PIXELS = 100_000_000;
export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Returns a message for the user, or null when the file can be tried. */
export function validateFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'This file type is not supported. Use a PNG, JPEG or WebP image.';
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_FILE_BYTES) return 'This file is larger than 40 MB. Choose a smaller image.';
  return null;
}

/** Scale so the longest side is at most max. Never enlarges. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): { width: number; height: number; scaled: boolean } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height, scaled: false };
  const f = max / longest;
  return { width: Math.max(1, Math.round(width * f)), height: Math.max(1, Math.round(height * f)), scaled: true };
}
