import { applyLut, equalizationLut } from '../../core/histogram';
import { histogram } from '../../core/stats';
import { fmt } from '../../core/trace';
import { at, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'histogram-equalization',
  name: 'Histogram equalization',
  summary: 'Spreads gray levels evenly; low-contrast images gain contrast, noise can grow.',
  unit: 2,
  family: 'histogram',
  input: 'gray',
  operation: 'point',
  params: [],
  formula: 's_k = \\operatorname{round}\\!\\left( (L-1) \\sum_{j=0}^{k} \\frac{n_j}{MN} \\right)',
  symbols: [
    'r_k: the k-th input gray level',
    's_k: its output level',
    'n_j: number of pixels with gray level j',
    'MN: total number of pixels',
    'L: number of gray levels',
  ],
  effects: {
    noise: 'Noise in flat, common gray ranges is stretched and becomes more visible.',
    detail: 'Detail in crowded gray ranges gains contrast; rare ranges are squeezed together.',
    edges: 'Edges between common gray levels become stronger.',
  },
  whenToUse: 'Use it on images whose gray levels crowd into a narrow band, such as hazy or underexposed photographs.',
  sideEffects: 'The output histogram is only roughly flat because gray levels cannot be split. It can exaggerate noise and make some images look harsh.',
  python: 'hist = np.bincount(img.ravel(), minlength=256)\ncdf = hist.cumsum() / img.size\nlut = np.floor(255 * cdf + 0.5)\ns = lut[img]',
  theoryId: 'unit2/histogram-equalization',
};

export const run: RunFn = (input, width, height, _params, ctx) => {
  const hist = histogram(input, ctx.levels);
  const lut = equalizationLut(hist);
  return { image: applyLut(input, lut), width, height, display: 'clip', kind: 'gray', extras: { lut } };
};

export const trace: TraceFn = (input, w, _h, x, y, _p, ctx) => {
  const L = ctx.levels;
  const r = Math.min(L - 1, Math.max(0, Math.round(at(input, w, x, y))));
  const hist = histogram(input, L);
  const N = input.length;
  let cum = 0;
  for (let j = 0; j <= r; j++) cum += hist[j];
  const cdf = cum / N;
  const raw = (L - 1) * cdf;
  return pointTrace(x, y, r, [
    `Gray level r = ${r}. The image has MN = ${N} pixels.`,
    `Pixels with level 0 to ${r}: ${cum}`,
    `CDF(${r}) = ${cum} / ${N} = ${fmt(cdf)}`,
    `s = (L − 1) × CDF = ${L - 1} × ${fmt(cdf)} = ${fmt(raw)}`,
  ], raw, L - 1);
};
