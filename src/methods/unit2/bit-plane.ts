import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'bit-plane',
  name: 'Bit-plane slicing',
  summary: 'Shows one binary digit of every pixel, or keeps only the top bit planes.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    {
      key: 'mode', label: 'Show', kind: 'select', default: 'plane',
      explain: 'One plane shows a single bit as black and white. "Keep planes k to top" zeroes the lower bits and shows what is left.',
      options: [{ value: 'plane', label: 'One bit plane' }, { value: 'top', label: 'Keep planes k to top' }],
    },
    { key: 'plane', label: 'Bit plane (k)', explain: 'Plane 0 is the least significant bit; plane 7 is the most significant in an 8-bit image.', kind: 'int', min: 0, max: 7, step: 1, default: 7 },
  ],
  formula: '\\text{bit}_k(r) = \\left\\lfloor \\frac{r}{2^k} \\right\\rfloor \\bmod 2',
  symbols: ['r: input gray level as an integer', 'k: bit plane number, 0 = least significant', 'bit_k(r): 0 or 1, shown as black or white'],
  effects: {
    noise: 'Low planes look like pure noise; high planes are almost noise-free.',
    detail: 'Fine detail lives in the middle planes; the top planes carry the overall shape.',
    edges: 'The top planes keep the main edges; lower planes show only small variations.',
  },
  whenToUse: 'Use it to see how much each bit contributes, and to judge how many bits are needed for a recognisable image.',
  sideEffects: 'It works on integers, so input values are rounded first. Planes at the top change abruptly, which looks harsh.',
  python: 'plane = ((img >> k) & 1) * 255\ntop = img & ~((1 << k) - 1)',
  theoryId: 'unit2/bit-plane-slicing',
};

const bitsOf = (levels: number) => Math.max(1, Math.round(Math.log2(levels)));
const toInt = (v: number, peak: number) => Math.min(peak, Math.max(0, Math.round(v)));

export const run: RunFn = (input, width, height, params, ctx) => {
  const peak = peakOf(ctx);
  const k = Math.min(Number(params.plane), bitsOf(ctx.levels) - 1);
  const single = params.mode === 'plane';
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const r = toInt(input[i], peak);
    out[i] = single ? ((r >> k) & 1) * peak : r & ~((1 << k) - 1);
  }
  return { image: out, width, height, display: 'clip', kind: single ? 'binary' : 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const peak = peakOf(ctx);
  const bits = bitsOf(ctx.levels);
  const k = Math.min(Number(params.plane), bits - 1);
  const r = toInt(at(input, w, x, y), peak);
  const bin = r.toString(2).padStart(bits, '0');
  const single = params.mode === 'plane';
  const raw = single ? ((r >> k) & 1) * peak : r & ~((1 << k) - 1);
  return pointTrace(x, y, r, [
    `r = ${r} in ${bits}-bit binary: ${bin} (bit ${bits - 1} on the left, bit 0 on the right)`,
    single ? `Bit ${k} is ${(r >> k) & 1}, so s = ${(r >> k) & 1} × (L − 1) = ${raw}` : `Clear bits 0 to ${k - 1}: ${bin.slice(0, bits - k)}${'0'.repeat(k)} = ${raw}`,
  ], raw, peak);
};
