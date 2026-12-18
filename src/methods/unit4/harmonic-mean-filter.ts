import { windowFilter } from '../../core/filter';
import { reduceHarmonic } from '../../core/restoration';
import { fmt, orderTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'harmonic-mean-filter',
  name: 'Harmonic mean filter',
  summary: 'Divides the count by the sum of reciprocals; removes salt noise and Gaussian noise, fails on pepper.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'nonlinear',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  formula: 'g(x,y) = \\frac{mn}{\\sum_{(s,t) \\in S_{xy}} \\dfrac{1}{f(s,t)}}',
  symbols: ['S_xy: the m × n window around (x, y)', 'f(s, t): the pixels in the window', 'mn: number of pixels in the window'],
  effects: {
    noise: 'Removes salt (bright) noise well, because a large value adds almost nothing to the sum of reciprocals. Handles Gaussian noise. Does not handle pepper noise.',
    detail: 'Keeps detail about as well as the geometric mean.',
    edges: 'Edges blur slightly.',
  },
  whenToUse: 'Use it when the noise is salt-like or Gaussian, and there are no black (pepper) pixels.',
  sideEffects: 'A single zero in the window makes the result zero, so pepper noise is made worse.',
  python: 'from scipy.stats import hmean\ns = scipy.ndimage.generic_filter(img.astype(float), hmean, size=3, mode="mirror")  # needs values > 0',
  theoryId: 'unit4/restoration-mean-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceHarmonic),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => {
    const raw = reduceHarmonic(Float32Array.from(s));
    const n = s.length;
    if (s[0] <= 0) return { raw, text: 'A value of 0 is in the window, so a reciprocal would be infinite and the result is 0.' };
    const sum = s.reduce((a, v) => a + 1 / v, 0);
    return { raw, text: `mn / Σ(1/v) = ${n} / ${fmt(sum)} = ${fmt(raw)}` };
  }, peakOf(ctx));
