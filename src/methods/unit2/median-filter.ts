import { fmt, orderTrace } from '../../core/trace';
import { reduceMedian, windowFilter } from '../../core/filter';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'median-filter',
  name: 'Median filter',
  summary: 'Replaces each pixel by the middle value of its neighbourhood; removes spikes and keeps edges.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'order-statistic',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood.')],
  effects: {
    noise: 'Removes salt-and-pepper spikes almost completely and reduces other noise modestly.',
    detail: 'Removes thin lines and small dots narrower than half the window; keeps larger shapes.',
    edges: 'Keeps edges sharp, though corners round off slightly.',
  },
  whenToUse: 'Use it for salt-and-pepper (impulse) noise, or whenever edges must stay sharp.',
  sideEffects: 'It is non-linear, so it has no kernel and no frequency response. Large windows erase real small features and can cause a painted look.',
  python: 's = cv2.medianBlur(img, n)  # note: OpenCV replicates the border; scipy.ndimage.median_filter(img, n, mode="mirror") reflects like this site',
  theoryId: 'unit2/median-filter',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, reduceMedian, true),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) =>
  orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => ({ raw: s[s.length >> 1], text: `The median is the middle value, number ${(s.length + 1) / 2}: ${fmt(s[s.length >> 1])}` }), peakOf(ctx));
