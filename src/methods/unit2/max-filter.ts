import { fmt, orderTrace } from '../../core/trace';
import { reduceMax, windowFilter } from '../../core/filter';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'max-filter',
  name: 'Max filter',
  summary: 'Takes the largest value in each neighbourhood; brightens, removes dark spikes.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'order-statistic',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  effects: {
    noise: 'Removes dark (pepper) noise but makes bright (salt) noise bigger.',
    detail: 'Thins dark details and grows bright ones.',
    edges: 'Bright regions expand, so dark edges move inward.',
  },
  whenToUse: 'Use it to remove pepper noise or to find the brightest points in an area.',
  sideEffects: 'The whole image gets brighter, and bright noise spreads. It is the grayscale version of dilation.',
  python: 's = scipy.ndimage.maximum_filter(img, n, mode="mirror")',
  theoryId: 'unit2/min-max-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceMax, false),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => ({ raw: s[s.length - 1], text: `The maximum is the last sorted value: ${fmt(s[s.length - 1])}` }), peakOf(ctx));
