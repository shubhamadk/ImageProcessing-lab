import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'inverse-log',
  name: 'Inverse log transform',
  summary: 'Expands bright values and compresses dark ones; undoes a log transform.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    { key: 'auto', label: 'Choose c automatically', explain: 'Picks c so that white stays white: c = (L − 1) / ln L.', kind: 'bool', default: true },
    { key: 'c', label: 'Scale (c)', explain: 'Divides the input inside the exponential. Only used when automatic scaling is off.', kind: 'number', min: 1, max: 100, step: 0.5, default: 40, enabledWhen: { key: 'auto', equals: false } },
  ],
  formula: 's = e^{r / c} - 1',
  symbols: ['r: input gray level', 's: output gray level', 'c: scale constant', 'e: base of the natural logarithm'],
  effects: {
    noise: 'Noise in bright areas is amplified; noise in dark areas is squeezed.',
    detail: 'Bright detail gains contrast; dark detail is crushed towards black.',
    edges: 'Edges in bright regions gain contrast; edges in dark regions fade.',
  },
  whenToUse: 'Use it to reverse a log transform, or to bring out detail in very bright areas.',
  sideEffects: 'Most of the image becomes dark. With a small c the bright end saturates quickly.',
  python: 'c = 255 / np.log(256)\ns = np.expm1(img / c)',
  theoryId: 'unit2/log-transform',
};

const cValue = (params: Record<string, number | string | boolean>, peak: number) =>
  params.auto ? peak / Math.log(peak + 1) : Number(params.c);

export const run: RunFn = (input, width, height, params, ctx) => {
  const c = cValue(params, peakOf(ctx));
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = Math.exp(Math.max(0, input[i]) / c) - 1;
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const peak = peakOf(ctx);
  const r = at(input, w, x, y);
  const c = cValue(params, peak);
  const raw = Math.exp(r / c) - 1;
  return pointTrace(x, y, r, [
    params.auto ? `c = (L − 1) / ln L = ${peak} / ln ${peak + 1} = ${fmt(c)}` : `c = ${fmt(c)}`,
    `s = e^(r / c) − 1 = e^(${r} / ${fmt(c)}) − 1 = ${fmt(Math.exp(r / c))} − 1 = ${fmt(raw)}`,
  ], raw, peak);
};
