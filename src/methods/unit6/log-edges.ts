import { correlate } from '../../core/filter';
import { fmt } from '../../core/trace';
import { logKernel, zeroCrossings } from '../../core/segmentation';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'log-edges',
  name: 'Laplacian of Gaussian (LoG)',
  summary: 'Smooths with a Gaussian, takes the Laplacian, and marks the zero crossings as edges.',
  unit: 6,
  family: 'edges',
  input: 'gray',
  operation: 'correlation',
  params: [
    { key: 'sigma', label: 'Sigma (σ)', explain: 'Width of the Gaussian. A larger σ ignores fine detail and noise and finds only coarse edges.', kind: 'number', min: 0.5, max: 5, step: 0.1, default: 2 },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'zero-crossings',
      explain: 'Zero crossings are the edges. The response is signed, with zero drawn as mid gray.',
      options: [{ value: 'zero-crossings', label: 'Zero crossings' }, { value: 'response', label: 'LoG response' }],
    },
    { key: 'step', label: 'Minimum step (% of the largest |response|)', explain: 'A zero crossing counts only if the response changes by at least this much across it. Raise it to remove weak edges.', kind: 'number', min: 0, max: 50, step: 1, default: 5, enabledWhen: { key: 'show', equals: 'zero-crossings' } },
  ],
  formula: '\\nabla^2 G(x,y) = \\frac{x^2 + y^2 - 2\\sigma^2}{\\sigma^4}\\, e^{-\\frac{x^2 + y^2}{2\\sigma^2}}, \\qquad g = \\nabla^2 G \\star f',
  symbols: ['G: the Gaussian of standard deviation σ', '∇²G: the LoG kernel, adjusted so its weights sum to 0', 'f: the image; g: the response; edges are where g changes sign'],
  effects: {
    noise: 'The Gaussian part suppresses noise; a larger σ suppresses more.',
    detail: 'Detail finer than about σ is ignored.',
    edges: 'Edges come out as closed, thin contours, which is the method’s advantage; it also marks weak ones, hence the minimum step.',
  },
  whenToUse: 'Use it for closed, one-pixel-thin edge contours at a chosen scale.',
  sideEffects: 'It rounds corners and can produce "spaghetti" of closed contours in textured regions. The response is signed, so it is drawn with zero at mid gray.',
  python: 'from scipy.ndimage import gaussian_laplace\nlog = gaussian_laplace(img.astype(float), sigma)',
  theoryId: 'unit6/edge-detection',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const R = correlate(input, width, height, logKernel(Number(params.sigma)), ctx.border);
  const max = R.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (params.show === 'response') return { image: R, width, height, display: 'signed-gray', kind: 'gray', extras: { note: `Largest |response| ${fmt(Number(max.toFixed(2)))}. Zero is drawn as mid gray.` } };
  const z = zeroCrossings(R, width, height, (Number(params.step) / 100) * max);
  return { image: Float32Array.from(z, (v) => (v ? peakOf(ctx) : 0)), width, height, display: 'clip', kind: 'binary', extras: { note: `${z.reduce((a, v) => a + v, 0)} zero-crossing pixels.` } };
};
