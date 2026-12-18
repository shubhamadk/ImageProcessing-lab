import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'intensity-slicing',
  name: 'Intensity slicing',
  summary: 'Highlights one band of gray levels and optionally keeps the rest.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    { key: 'A', label: 'Lower level (A)', explain: 'Bottom of the band to highlight.', kind: 'int', min: 0, max: 255, step: 1, default: 100 },
    { key: 'B', label: 'Upper level (B)', explain: 'Top of the band to highlight.', kind: 'int', min: 0, max: 255, step: 1, default: 150 },
    {
      key: 'background', label: 'Outside the band', kind: 'select', default: 'keep',
      explain: 'Keep the original gray values, or set everything outside the band to black.',
      options: [{ value: 'keep', label: 'Keep original values' }, { value: 'black', label: 'Black' }],
    },
  ],
  formula: 's = \\begin{cases} L - 1 & A \\le r \\le B \\\\ r \\text{ (or } 0\\text{)} & \\text{otherwise} \\end{cases}',
  symbols: ['r: input gray level', 's: output gray level', '[A, B]: the band to highlight', 'L: number of gray levels'],
  effects: {
    noise: 'Noise inside the band shows as white speckle; outside it is kept or removed.',
    detail: 'Detail inside the band is lost (all white); outside it is kept only if the background is kept.',
    edges: 'Edges appear wherever a region enters or leaves the band.',
  },
  whenToUse: 'Use it to find all regions in a known gray range, such as a particular tissue or material.',
  sideEffects: 'Regions just outside the band are not highlighted, so a badly chosen band misses part of the object.',
  python: 'mask = (img >= A) & (img <= B)\ns = np.where(mask, 255, img)  # or np.where(mask, 255, 0)',
  theoryId: 'unit2/intensity-slicing',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const A = Number(params.A), B = Number(params.B);
  const keep = params.background === 'keep';
  const peak = peakOf(ctx);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i] >= A && input[i] <= B ? peak : keep ? input[i] : 0;
  return { image: out, width, height, display: 'clip', kind: keep ? 'gray' : 'binary' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const r = at(input, w, x, y);
  const A = Number(params.A), B = Number(params.B);
  const peak = peakOf(ctx);
  const inBand = r >= A && r <= B;
  const raw = inBand ? peak : params.background === 'keep' ? r : 0;
  return pointTrace(x, y, r, [
    `Is ${A} ≤ r ≤ ${B}? r = ${r}: ${inBand ? 'yes, so s = L − 1 = ' + peak : 'no, so s = ' + (params.background === 'keep' ? 'r = ' + r : '0')}`,
  ], raw, peak);
};
