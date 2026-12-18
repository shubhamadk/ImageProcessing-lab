import { fmt, orderTrace } from '../../core/trace';
import { reduceMin, windowFilter } from '../../core/filter';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'min-filter',
  name: 'Min filter',
  summary: 'Takes the smallest value in each neighbourhood; darkens, removes bright spikes.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'order-statistic',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  effects: {
    noise: 'Removes bright (salt) noise but makes dark (pepper) noise bigger.',
    detail: 'Thins bright details and grows dark ones.',
    edges: 'Dark regions expand, so bright edges move inward.',
  },
  whenToUse: 'Use it to remove salt noise or to shrink bright objects.',
  sideEffects: 'The whole image gets darker, and dark noise spreads. It is the grayscale version of erosion.',
  python: 's = scipy.ndimage.minimum_filter(img, n, mode="mirror")',
  theoryId: 'unit2/min-max-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceMin, false),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => ({ raw: s[0], text: `The minimum is the first sorted value: ${fmt(s[0])}` }), peakOf(ctx));
