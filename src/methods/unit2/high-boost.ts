import { boxKernel, correlate } from '../../core/filter';
import { correlationTrace, fmt, roundClipStep } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'high-boost',
  name: 'High-boost filter',
  summary: 'Amplifies the original, then subtracts a blurred copy; sharpens while keeping the picture.',
  unit: 2,
  family: 'sharpening',
  input: 'gray',
  operation: 'correlation',
  params: [
    { key: 'A', label: 'Boost (A)', explain: 'A = 1 gives a pure high-pass result. Larger A keeps more of the original picture alongside the sharpening.', kind: 'number', min: 1, max: 5, step: 0.1, default: 1.5 },
    sizeParam(3, 'Side of the mean filter used for the blurred copy.', 11, 'Blur window size'),
  ],
  formula: 'g = A\\, f - \\bar f = (A - 1)\\, f + (f - \\bar f)',
  symbols: ['f: input image; f̄: its mean-filtered (blurred) copy', 'A: boost factor, 1 or more', 'g: output'],
  effects: {
    noise: 'Amplifies noise, like any sharpening filter.',
    detail: 'Fine detail is emphasised while the overall brightness stays.',
    edges: 'Edges are sharpened; with A close to 1 the result is mostly edges.',
  },
  whenToUse: 'Use it when a plain high-pass result loses too much of the original image and you want sharpening on top of the picture.',
  sideEffects: 'With A = 1 the result is signed and mostly dark. A above about 2 brightens the image and may clip highlights.',
  python: 'blur = cv2.blur(img.astype(np.float32), (n, n), borderType=cv2.BORDER_REFLECT_101)\ns = np.clip(A * img - blur, 0, 255)',
  theoryId: 'unit2/high-boost',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const A = Number(params.A);
  const blur = correlate(input, width, height, boxKernel(oddSize(params.size)), ctx.border);
  const out = new Float32Array(input.length);
  for (let i = 0; i < out.length; i++) out[i] = A * input[i] - blur[i];
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const n = oddSize(params.size);
  const A = Number(params.A);
  const t = correlationTrace(input, w, h, x, y, Array.from({ length: n }, () => Array(n).fill(1)), n * n, ctx.border, peakOf(ctx));
  const blur = t.raw;
  t.steps.pop();
  t.steps.push(`Blurred value f̄ = ${fmt(blur)}`);
  t.raw = A * t.input - blur;
  t.steps.push(`g = A·f − f̄ = ${fmt(A)} × ${t.input} − ${fmt(blur)} = ${fmt(t.raw)}`, roundClipStep(t.raw, peakOf(ctx)));
  return t;
};
