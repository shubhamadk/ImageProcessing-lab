import { addField, gaussianField, rng } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-gaussian',
  name: 'Gaussian noise',
  summary: 'Adds bell-curve distributed noise to every pixel.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: "mean", label: "Mean", explain: "Average of the noise. Anything other than 0 also shifts the brightness.", kind: "number", min: -50, max: 50, step: 1, default: 0 },
    { key: "sigma", label: "Standard deviation (σ)", explain: "How strong the noise is. About two thirds of the noise values fall within ±σ.", kind: "number", min: 1, max: 80, step: 1, default: 25 },
    seedParam,
  ],
  formula: 'p(z) = \\frac{1}{\\sqrt{2\\pi}\\,\\sigma}\\, e^{-(z-\\mu)^2 / 2\\sigma^2}',
  symbols: ['z: noise value', 'μ: mean', 'σ: standard deviation'],
  effects: {
    noise: 'Every pixel is changed by a small random amount, so the whole image looks grainy.',
    detail: 'Fine detail is buried when σ is large.',
    edges: 'Edges remain visible but look jagged.',
  },
  whenToUse: 'Use it to model sensor and electronic noise, and to test smoothing filters.',
  sideEffects: 'Clipping at 0 and 255 slightly bends the noise statistics in very dark or bright areas.',
  python: 'n = np.random.default_rng(seed).normal(mu, sigma, img.shape)\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (n: number, w: number, h: number, p: Params): Float32Array => {
  const rand = rng(Number(p.seed));
  void w; void h;
  return gaussianField(n, Number(p.mean), Number(p.sigma), rand);
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: addField(input, field(input.length, width, height, params), peakOf(ctx)),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const f = field(input.length, w, h, params);
  const v = input[y * w + x];
  const n = f[y * w + x];
  return {
    x, y, input: v,
    steps: [`Noise value at this pixel (from seed ${params.seed}): ${fmt(n)}`, `f + n = ${v} + ${fmt(n)} = ${fmt(v + n)}`, roundClipStep(v + n, peakOf(ctx))],
    raw: v + n,
  };
};
