import { windowFilter } from '../../core/filter';
import { reduceMidpoint } from '../../core/restoration';
import { fmt, orderTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'midpoint-filter',
  name: 'Midpoint filter',
  summary: 'Averages the smallest and the largest value in the window; good for Gaussian and uniform noise.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'order-statistic',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  formula: 'g(x,y) = \\frac{1}{2}\\left[\\max_{(s,t) \\in S_{xy}} f(s,t) + \\min_{(s,t) \\in S_{xy}} f(s,t)\\right]',
  symbols: ['S_xy: the window around (x, y)', 'max, min: the largest and smallest values in the window'],
  effects: {
    noise: 'Works best for randomly spread noise such as Gaussian or uniform. Poor on salt-and-pepper noise, since a spike is the min or max.',
    detail: 'Fine detail is blurred.',
    edges: 'Edges blur and can shift.',
  },
  whenToUse: 'Use it for light Gaussian or uniform noise, when the median and mean filters are not enough.',
  sideEffects: 'It depends on only two pixels, so it is very sensitive to a single bad one.',
  python: 's = (scipy.ndimage.minimum_filter(img, 3, mode="mirror") + scipy.ndimage.maximum_filter(img, 3, mode="mirror")) / 2',
  theoryId: 'unit4/order-restoration-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceMidpoint, true),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => ({
    raw: (s[0] + s[s.length - 1]) / 2,
    text: `Midpoint = (minimum + maximum) / 2 = (${fmt(s[0])} + ${fmt(s[s.length - 1])}) / 2 = ${fmt((s[0] + s[s.length - 1]) / 2)}`,
  }), peakOf(ctx));
