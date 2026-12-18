import { correlate, gaussianKernel, sizeForSigma } from '../../core/filter';
import { correlationTrace, fmt, roundClipStep } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'unsharp-mask',
  name: 'Unsharp masking',
  summary: 'Adds back the difference between the image and a blurred copy; sharpens edges.',
  unit: 2,
  family: 'sharpening',
  input: 'gray',
  operation: 'correlation',
  params: [
    { key: 'sigma', label: 'Blur radius (σ)', explain: 'Width of the Gaussian blur. Larger σ sharpens coarser features.', kind: 'number', min: 0.5, max: 4, step: 0.1, default: 1.5 },
    { key: 'amount', label: 'Amount (k)', explain: 'How much of the detail mask to add. 1 is classic unsharp masking; larger values sharpen more.', kind: 'number', min: 0, max: 5, step: 0.1, default: 1 },
  ],
  formula: 'g_{\\text{mask}} = f - \\bar f, \\qquad g = f + k\\, g_{\\text{mask}}',
  symbols: ['f: input image; f̄: Gaussian-blurred copy', 'g_mask: the detail mask f − f̄', 'k: amount; k = 1 is unsharp masking, k > 1 is high-boost', 'g: output'],
  effects: {
    noise: 'Amplifies noise somewhat, mainly the noise of a size that survives the blur.',
    detail: 'Detail around the blur scale is emphasised.',
    edges: 'Edges are crisper, with a thin bright and dark halo on each side.',
  },
  whenToUse: 'Use it to sharpen photographs and scans. It gives more control than a fixed sharpening kernel.',
  sideEffects: 'Too large an amount creates halos and clips highlights. Smooth, noisy areas get gritty.',
  python: 'blur = cv2.GaussianBlur(img.astype(np.float32), (0, 0), sigma, borderType=cv2.BORDER_REFLECT_101)\ns = np.clip(img + k * (img - blur), 0, 255)',
  theoryId: 'unit2/unsharp-masking',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const sigma = Number(params.sigma);
  const k = Number(params.amount);
  const blur = correlate(input, width, height, gaussianKernel(sizeForSigma(sigma), sigma), ctx.border);
  const out = new Float32Array(input.length);
  for (let i = 0; i < out.length; i++) out[i] = input[i] + k * (input[i] - blur[i]);
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const sigma = Number(params.sigma);
  const k = Number(params.amount);
  const t = correlationTrace(input, w, h, x, y, gaussianKernel(sizeForSigma(sigma), sigma), 1, ctx.border, peakOf(ctx), 4);
  const blur = t.raw;
  t.steps.pop();
  t.steps.push(`Blurred value f̄ = ${fmt(blur)}`, `Mask = f − f̄ = ${t.input} − ${fmt(blur)} = ${fmt(t.input - blur)}`);
  t.raw = t.input + k * (t.input - blur);
  t.steps.push(`g = f + k × mask = ${t.input} + ${fmt(k)} × ${fmt(t.input - blur)} = ${fmt(t.raw)}`, roundClipStep(t.raw, peakOf(ctx)));
  return t;
};
