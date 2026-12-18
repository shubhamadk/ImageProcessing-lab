import { correlate } from '../../core/filter';
import { correlationTrace } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'weighted-mean-filter',
  name: 'Weighted mean filter',
  summary: 'Averages with more weight at the centre; smooths with less blocky blur.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'correlation',
  restoration: true,
  params: [
    {
      key: 'size', label: 'Kernel', kind: 'select', default: '3',
      explain: 'The 3 × 3 kernel weights 1-2-1 across and down. The 5 × 5 kernel uses the next row of Pascal’s triangle, 1-4-6-4-1.',
      options: [{ value: '3', label: '3 × 3' }, { value: '5', label: '5 × 5' }],
    },
  ],
  formula: 'g(x, y) = \\frac{1}{\\sum w} \\sum_{i}\\sum_{j} w(i, j)\\, f(x + i, y + j)',
  symbols: ['w(i, j): the weight at offset (i, j)', 'Σw: sum of all weights (16 for the 3 × 3 kernel, 256 for the 5 × 5)'],
  effects: {
    noise: 'Reduces random noise a little less than a plain mean of the same size.',
    detail: 'Blurs fine detail, but keeps slightly more of it than the plain mean.',
    edges: 'Edges soften, with a smoother transition than the mean filter gives.',
  },
  whenToUse: 'Use it when a plain mean looks blocky. It is a coarse approximation of a Gaussian blur.',
  sideEffects: 'Like all linear smoothing, it spreads impulse noise rather than removing it.',
  python: 'k = np.array([[1, 2, 1], [2, 4, 2], [1, 2, 1]]) / 16\ns = cv2.filter2D(img, -1, k, borderType=cv2.BORDER_REFLECT_101)',
  theoryId: 'unit2/mean-filter',
};

function kernelFor(params: Params): { k: number[][]; divisor: number } {
  const row = String(params.size) === '5' ? [1, 4, 6, 4, 1] : [1, 2, 1];
  const k = row.map((a) => row.map((b) => a * b));
  return { k, divisor: k.flat().reduce((a, b) => a + b, 0) };
}

export const run: RunFn = (input, width, height, params, ctx) => {
  const { k, divisor } = kernelFor(params);
  return { image: correlate(input, width, height, k.map((r) => r.map((v) => v / divisor)), ctx.border), width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const { k, divisor } = kernelFor(params);
  return correlationTrace(input, w, h, x, y, k, divisor, ctx.border, peakOf(ctx));
};
