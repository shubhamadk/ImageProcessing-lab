import { boxKernel, correlate } from '../../core/filter';
import { correlationTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'mean-filter',
  name: 'Mean filter',
  summary: 'Averages each neighbourhood; removes fine noise, blurs edges and detail.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'correlation',
  restoration: true,
  params: [sizeParam(3, 'Side of the square neighbourhood. Larger windows smooth more and blur more.')],
  formula: 'g(x, y) = \\frac{1}{n^2} \\sum_{i=-a}^{a} \\sum_{j=-a}^{a} f(x + i, y + j), \\quad n = 2a + 1',
  symbols: ['f: input image; g: output image', 'n: window side (odd)', 'a = (n − 1) / 2: how far the window reaches from the centre'],
  effects: {
    noise: 'Reduces random noise, roughly in proportion to the window area. Spreads spikes instead of removing them.',
    detail: 'Fine detail is blurred away; the larger the window, the coarser the blur.',
    edges: 'Edges become soft ramps about one window wide.',
  },
  whenToUse: 'Use it for mild random (Gaussian-like) noise, or as a first step before thresholding or edge detection.',
  sideEffects: 'Salt-and-pepper spikes are smeared into gray blotches. The kernel is symmetric, so correlation and convolution give the same result.',
  python: 's = cv2.blur(img, (n, n), borderType=cv2.BORDER_REFLECT_101)',
  theoryId: 'unit2/mean-filter',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: correlate(input, width, height, boxKernel(oddSize(params.size)), ctx.border),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const n = oddSize(params.size);
  return correlationTrace(input, w, h, x, y, Array.from({ length: n }, () => Array(n).fill(1)), n * n, ctx.border, peakOf(ctx));
};
