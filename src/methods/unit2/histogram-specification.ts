import { applyLut, specificationLut, targetCdfTable } from '../../core/histogram';
import { histogram } from '../../core/stats';
import { at, pointTrace } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'histogram-specification',
  name: 'Histogram specification',
  summary: 'Reshapes the histogram to a chosen target instead of a flat one.',
  unit: 2,
  family: 'histogram',
  input: 'gray',
  operation: 'point',
  params: [
    {
      key: 'shape', label: 'Target shape', kind: 'select', default: 'gaussian',
      explain: 'The histogram you want the result to follow. Gaussian has one peak; two peaks puts dark and bright groups either side of the mean.',
      options: [{ value: 'gaussian', label: 'One peak' }, { value: 'bimodal', label: 'Two peaks' }],
    },
    { key: 'mean', label: 'Centre', explain: 'Gray level of the peak (or of the middle between the two peaks).', kind: 'int', min: 0, max: 255, step: 1, default: 128 },
    { key: 'spread', label: 'Spread', explain: 'Width of each peak, as a standard deviation in gray levels.', kind: 'int', min: 5, max: 100, step: 1, default: 40 },
  ],
  formula: 'z_q = G^{-1}(s_k), \\quad s_k = T(r_k),\\; G(z_q) = \\operatorname{round}\\!\\left((L-1)\\sum_{i \\le q} p_z(z_i)\\right)',
  symbols: [
    'r_k: input gray level; s_k: its equalized level',
    'p_z: the target histogram (as probabilities); G: its cumulative table',
    'z_q: output gray level, the one whose G is closest to s_k',
  ],
  effects: {
    noise: 'Noise in the ranges that get stretched becomes more visible.',
    detail: 'Detail follows the target: where the target is tall, many input levels are packed together.',
    edges: 'Edge contrast changes wherever the mapping is steep.',
  },
  whenToUse: 'Use it when plain equalization is too harsh, or when several images should share the same brightness distribution.',
  sideEffects: 'Output only approximates the target. A very narrow target crushes the image into a few levels.',
  python: 'from skimage.exposure import match_histograms\ns = match_histograms(img, reference)',
  theoryId: 'unit2/histogram-specification',
};

export function targetWeights(params: Params, levels: number): Float64Array {
  const scale = (levels - 1) / 255;
  const mean = Number(params.mean) * scale;
  const sd = Math.max(0.5, Number(params.spread) * scale);
  const g = (z: number, m: number) => Math.exp(-((z - m) ** 2) / (2 * sd * sd));
  return Float64Array.from({ length: levels }, (_, z) =>
    params.shape === 'bimodal' ? g(z, mean - 2 * sd) + g(z, mean + 2 * sd) : g(z, mean),
  );
}

export const run: RunFn = (input, width, height, params, ctx) => {
  const weights = targetWeights(params, ctx.levels);
  const lut = specificationLut(histogram(input, ctx.levels), weights);
  return { image: applyLut(input, lut), width, height, display: 'clip', kind: 'gray', extras: { lut, target: weights } };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const L = ctx.levels;
  const r = Math.min(L - 1, Math.max(0, Math.round(at(input, w, x, y))));
  const hist = histogram(input, L);
  let cum = 0;
  for (let j = 0; j <= r; j++) cum += hist[j];
  const sk = Math.floor(((L - 1) * cum) / input.length + 0.5);
  const G = targetCdfTable(targetWeights(params, L));
  let q = 0;
  for (let i = 0; i < L; i++) if (Math.abs(G[i] - sk) < Math.abs(G[q] - sk)) q = i;
  return pointTrace(x, y, r, [
    `Equalize first: s = round((L − 1) × ${cum} / ${input.length}) = ${sk}`,
    `Cumulative table of the target: G(z) = round((L − 1) × target CDF(z)). Closest value to ${sk}: G(${q}) = ${G[q]}`,
    `The output level is z = ${q}.`,
  ], q, L - 1);
};
