import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'log',
  name: 'Log transform',
  summary: 'Expands dark values and compresses bright ones; good for wide-range data.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    { key: 'auto', label: 'Choose c automatically', explain: 'Picks c so that white stays white: c = (L − 1) / ln L.', kind: 'bool', default: true },
    { key: 'c', label: 'Scale (c)', explain: 'Multiplier in front of the logarithm. Only used when automatic scaling is off.', kind: 'number', min: 1, max: 100, step: 0.5, default: 40, enabledWhen: { key: 'auto', equals: false } },
  ],
  formula: 's = c \\, \\ln(1 + r)',
  symbols: ['r: input gray level (0 or more)', 's: output gray level', 'c: scale constant', 'ln: natural logarithm'],
  effects: {
    noise: 'Noise in dark areas is amplified; noise in bright areas is squeezed.',
    detail: 'Dark detail becomes much easier to see; bright detail loses contrast.',
    edges: 'Edges in dark regions gain contrast; edges in bright regions lose it.',
  },
  whenToUse: 'Use it on data with a huge range, such as a Fourier spectrum, or on an image with important detail hidden in the shadows.',
  sideEffects: 'Bright areas wash out. The +1 inside the logarithm keeps black at zero.',
  python: 'c = 255 / np.log(256)\ns = c * np.log1p(img.astype(np.float64))',
  theoryId: 'unit2/log-transform',
};

const cValue = (params: Record<string, number | string | boolean>, peak: number) =>
  params.auto ? peak / Math.log(peak + 1) : Number(params.c);

export const run: RunFn = (input, width, height, params, ctx) => {
  const c = cValue(params, peakOf(ctx));
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = c * Math.log(1 + Math.max(0, input[i]));
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const peak = peakOf(ctx);
  const r = at(input, w, x, y);
  const c = cValue(params, peak);
  const raw = c * Math.log(1 + r);
  return pointTrace(x, y, r, [
    params.auto ? `c = (L − 1) / ln L = ${peak} / ln ${peak + 1} = ${fmt(c)}` : `c = ${fmt(c)}`,
    `s = c · ln(1 + r) = ${fmt(c)} × ln(${1 + r}) = ${fmt(c)} × ${fmt(Math.log(1 + r))} = ${fmt(raw)}`,
  ], raw, peak);
};
