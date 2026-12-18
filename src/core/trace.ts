/** Helpers that write the step-by-step arithmetic shown by the pixel inspector. */
import { resolveIndex, samplePixel, borderLabels, type BorderMode } from './image';

export interface PixelTrace {
  x: number;
  y: number;
  /** Input value at (x, y). */
  input: number;
  /** Rows of the neighbourhood used, centre pixel at the middle. */
  neighbourhood?: number[][];
  kernel?: number[][];
  /** For order-statistic filters: the neighbourhood sorted ascending. */
  sorted?: number[];
  steps: string[];
  /** Result before rounding and clipping. */
  raw: number;
}

export type TraceFn = (
  input: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
  params: Record<string, number | string | boolean>,
  ctx: { border: BorderMode; levels: number },
) => PixelTrace;

/** Up to 4 decimals, trailing zeros removed. */
export function fmt(v: number): string {
  if (Number.isInteger(v)) return String(v);
  return String(Number(v.toFixed(4)));
}

export function neighbourhoodRows(src: Float32Array, w: number, h: number, x: number, y: number, size: number, border: BorderMode): number[][] {
  const r = size >> 1;
  const rows: number[][] = [];
  for (let dy = -r; dy <= r; dy++) {
    const row: number[] = [];
    for (let dx = -r; dx <= r; dx++) row.push(samplePixel({ width: w, height: h, data: src }, x + dx, y + dy, border));
    rows.push(row);
  }
  return rows;
}

export function borderNote(w: number, h: number, x: number, y: number, size: number, border: BorderMode): string | null {
  const r = size >> 1;
  let outside = 0;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) outside++;
  if (outside === 0) return null;
  return `Border: ${outside} of ${size * size} neighbours lie outside the image and are supplied by "${borderLabels[border]}".`;
}

export function roundClipStep(raw: number, peak: number): string {
  const rounded = Math.floor(raw + 0.5);
  const clipped = Math.min(peak, Math.max(0, rounded));
  const clip = clipped !== rounded ? `, clipped to ${clipped}` : '';
  return `Round to the nearest integer: ${rounded}${clip}.`;
}

/** Full trace of a correlation with a (possibly integer) kernel divided by `divisor`. */
export function correlationTrace(
  src: Float32Array, w: number, h: number, x: number, y: number,
  kernel: number[][], divisor: number, border: BorderMode, peak: number, weightDecimals?: number,
): PixelTrace {
  const size = kernel.length;
  const shownWeight = (k: number) => (weightDecimals === undefined ? fmt(k) : fmt(Number(k.toFixed(weightDecimals))));
  const rows = neighbourhoodRows(src, w, h, x, y, size, border);
  const steps: string[] = [];
  const note = borderNote(w, h, x, y, size, border);
  if (note) steps.push(note);
  let sum = 0;
  kernel.forEach((krow, i) => {
    const terms = krow.map((k, j) => `(${shownWeight(k)} × ${fmt(rows[i][j])})`);
    const rowSum = krow.reduce((a, k, j) => a + k * rows[i][j], 0);
    sum += rowSum;
    steps.push(`Row ${i + 1}: ${terms.join(' + ')} = ${fmt(rowSum)}`);
  });
  if (weightDecimals !== undefined) steps.push(`Weights are shown to ${weightDecimals} decimals; the sums use the exact weights.`);
  steps.push(`Sum of the rows = ${fmt(sum)}`);
  const raw = sum / divisor;
  if (divisor !== 1) steps.push(`Divide by ${fmt(divisor)}: ${fmt(sum)} / ${fmt(divisor)} = ${fmt(raw)}`);
  steps.push(roundClipStep(raw, peak));
  const shownKernel = weightDecimals === undefined ? kernel : kernel.map((r) => r.map((k) => Number(k.toFixed(weightDecimals))));
  return { x, y, input: rows[size >> 1][size >> 1], neighbourhood: rows, kernel: shownKernel, steps, raw };
}

export function inside(w: number, h: number, x: number, y: number): boolean {
  return resolveIndex(x, w, 'zero') >= 0 && resolveIndex(y, h, 'zero') >= 0;
}

/** Trace for order-statistic filters: neighbourhood, sorted list, and the value picked. */
export function orderTrace(
  src: Float32Array, w: number, h: number, x: number, y: number,
  size: number, border: BorderMode, pick: (sorted: number[]) => { raw: number; text: string }, peak: number,
): PixelTrace {
  const rows = neighbourhoodRows(src, w, h, x, y, size, border);
  const sorted = rows.flat().sort((a, b) => a - b);
  const steps: string[] = [];
  const note = borderNote(w, h, x, y, size, border);
  if (note) steps.push(note);
  steps.push(`Sorted neighbourhood (${sorted.length} values): ${sorted.map(fmt).join(', ')}`);
  const { raw, text } = pick(sorted);
  steps.push(text, roundClipStep(raw, peak));
  return { x, y, input: rows[size >> 1][size >> 1], neighbourhood: rows, sorted, steps, raw };
}
