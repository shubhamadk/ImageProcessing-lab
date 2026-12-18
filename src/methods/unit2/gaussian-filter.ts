import { correlate, gaussianKernel } from '../../core/filter';
import { correlationTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'gaussian-filter',
  name: 'Gaussian filter',
  summary: 'Blurs with a bell-shaped kernel; smooth, natural blur with no blocky artefacts.',
  unit: 2,
  family: 'smoothing',
  input: 'gray',
  operation: 'correlation',
  restoration: true,
  params: [
    sizeParam(5, 'Side of the kernel. Keep it at about 6σ + 1 or more, or the kernel is cut off too early.'),
    { key: 'sigma', label: 'Sigma (σ)', explain: 'Width of the bell curve in pixels. Larger σ blurs more.', kind: 'number', min: 0.3, max: 5, step: 0.1, default: 1 },
  ],
  formula: 'h(x, y) = \\frac{1}{Z}\\, e^{-\\frac{x^2 + y^2}{2\\sigma^2}}, \\quad g = f \\star h',
  symbols: ['σ: standard deviation of the bell curve', 'Z: normalising constant so the weights sum to 1', 'x, y: offsets from the kernel centre', '⋆: correlation (the kernel is symmetric, so convolution gives the same result)'],
  effects: {
    noise: 'Reduces random noise; spikes are spread out, not removed.',
    detail: 'Fine detail is blurred, with a smooth, isotropic fall-off controlled by σ.',
    edges: 'Edges soften into smooth ramps without ringing.',
  },
  whenToUse: 'Use it for general-purpose smoothing before edge detection, and as the blur inside unsharp masking.',
  sideEffects: 'If the kernel is too small for σ, it is truncated and behaves like a mean filter.',
  python: 's = cv2.GaussianBlur(img, (n, n), sigma, borderType=cv2.BORDER_REFLECT_101)',
  theoryId: 'unit2/gaussian-filter',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: correlate(input, width, height, gaussianKernel(oddSize(params.size), Number(params.sigma)), ctx.border),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  return correlationTrace(input, w, h, x, y, gaussianKernel(oddSize(params.size), Number(params.sigma)), 1, ctx.border, peakOf(ctx), 4);
};
