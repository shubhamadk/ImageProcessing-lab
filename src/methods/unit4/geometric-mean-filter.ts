import { windowFilter } from '../../core/filter';
import { reduceGeometric } from '../../core/restoration';
import { fmt, orderTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'geometric-mean-filter',
  name: 'Geometric mean filter',
  summary: 'Multiplies the window values and takes the n-th root; smooths like a mean with less blur.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'nonlinear',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  formula: 'g(x,y) = \\left[\\prod_{(s,t) \\in S_{xy}} f(s,t)\\right]^{1/mn}',
  symbols: ['S_xy: the m × n window around (x, y)', 'f(s, t): the pixels in the window', 'mn: number of pixels in the window'],
  effects: {
    noise: 'Reduces Gaussian and uniform noise about as well as the arithmetic mean.',
    detail: 'Loses less detail than the arithmetic mean of the same size.',
    edges: 'Edges blur, a little less than with the arithmetic mean.',
  },
  whenToUse: 'Use it for Gaussian-type noise when you want a little less blurring than the arithmetic mean gives.',
  sideEffects: 'A single zero (a black pixel) in the window makes the output zero, so it turns pepper noise into larger black spots.',
  python: 'from scipy.stats import gmean\ns = scipy.ndimage.generic_filter(img.astype(float), gmean, size=3, mode="mirror")',
  theoryId: 'unit4/restoration-mean-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceGeometric),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => {
    const raw = reduceGeometric(Float32Array.from(s));
    const n = s.length;
    return { raw, text: s[0] <= 0 ? `A value of 0 is in the window, so the product is 0 and the result is 0.` : `(product of the ${n} values)^(1/${n}) = exp(mean of the logs) = ${fmt(raw)}` };
  }, peakOf(ctx));
