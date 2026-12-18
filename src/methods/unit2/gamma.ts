import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'gamma',
  name: 'Gamma (power law)',
  summary: 'Reshapes brightness; gamma below 1 lifts shadows, above 1 deepens them.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    {
      key: 'gamma',
      label: 'Gamma (γ)',
      explain: 'Below 1 brightens dark areas. Above 1 darkens the image and spreads out the bright values.',
      kind: 'number',
      min: 0.1,
      max: 5,
      step: 0.05,
      default: 0.5,
    },
    {
      key: 'c',
      label: 'Scale (c)',
      explain: 'Multiplies the result. Values above 1 push bright pixels past white, where they are clipped.',
      kind: 'number',
      min: 0.1,
      max: 2,
      step: 0.05,
      default: 1,
    },
  ],
  formula: 's = (L - 1) \\cdot c \\cdot \\left(\\frac{r}{L - 1}\\right)^{\\gamma}',
  symbols: [
    'r: input gray level, from 0 to L − 1',
    's: output gray level',
    'L: number of gray levels (256 for 8-bit images)',
    'γ: gamma, the exponent',
    'c: scale constant',
  ],
  effects: {
    noise: 'Noise in the stretched range becomes more visible; in the compressed range it fades.',
    detail: 'Gamma below 1 reveals shadow detail. Gamma above 1 reveals detail in bright areas.',
    edges: 'Edge contrast grows where the curve is steep and shrinks where it is flat.',
  },
  whenToUse: 'Use it to fix an image that is too dark or too washed out without changing black and white.',
  sideEffects: 'Pixels that were already clipped stay clipped, and a strong gamma can make flat areas look noisy.',
  python: 's = np.clip(255 * c * (img / 255.0) ** gamma, 0, 255).astype(np.uint8)',
  theoryId: 'unit2/gamma',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const gamma = Number(params.gamma);
  const c = Number(params.c);
  const peak = peakOf(ctx);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const r = Math.min(peak, Math.max(0, input[i])) / peak;
    out[i] = peak * c * Math.pow(r, gamma);
  }
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const r = at(input, w, x, y);
  const peak = peakOf(ctx);
  const gamma = Number(params.gamma);
  const c = Number(params.c);
  const norm = r / peak;
  const raw = peak * c * Math.pow(norm, gamma);
  return pointTrace(x, y, r, [
    `Normalise: r / (L − 1) = ${r} / ${peak} = ${fmt(norm)}`,
    `Raise to γ = ${fmt(gamma)}: ${fmt(norm)}^${fmt(gamma)} = ${fmt(Math.pow(norm, gamma))}`,
    `s = (L − 1) · c · that = ${peak} × ${fmt(c)} × ${fmt(Math.pow(norm, gamma))} = ${fmt(raw)}`,
  ], raw, peak);
};
