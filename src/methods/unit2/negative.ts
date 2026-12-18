import { pointTrace, at, peakOf } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'negative',
  name: 'Negative',
  summary: 'Reverses light and dark; noise, detail and edges are all kept.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [],
  formula: 's = (L - 1) - r',
  symbols: ['r: input gray level', 's: output gray level', 'L: number of gray levels (256 for 8-bit images)'],
  effects: {
    noise: 'Noise stays; it is only flipped in brightness.',
    detail: 'All detail is kept, with light and dark swapped.',
    edges: 'Edges stay in place, with their contrast direction reversed.',
  },
  whenToUse:
    'Use it when the interesting detail is dark on a large bright area, as in some medical images, where reversing the scale makes it easier to see.',
  sideEffects: 'It removes no information, but it can make a normal photograph look unnatural.',
  python: 's = 255 - img  # img is a uint8 array',
  theoryId: 'unit2/negative',
};

export const run: RunFn = (input, width, height, _params, ctx) => {
  const peak = peakOf(ctx);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = peak - input[i];
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, _p, ctx) => {
  const r = at(input, w, x, y);
  const peak = peakOf(ctx);
  return pointTrace(x, y, r, [`s = (L − 1) − r = ${peak} − ${r} = ${peak - r}`], peak - r, peak);
};
