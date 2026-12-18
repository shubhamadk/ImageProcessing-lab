import { adaptiveThreshold } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import { correlationTrace } from '../../core/trace';
import { boxKernel, gaussianKernel } from '../../core/filter';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'adaptive-threshold',
  name: 'Adaptive (local) threshold',
  summary: 'Compares each pixel with the average of its own neighbourhood; copes with uneven lighting.',
  unit: 6,
  family: 'thresholding',
  input: 'gray',
  operation: 'correlation',
  params: [
    sizeParam(15, 'Side of the window used for the local average. It should be larger than the features to keep.', 99, 'Window size'),
    { key: 'C', label: 'Offset (C)', explain: 'A pixel is white if it is brighter than the local average minus C. A larger C makes more pixels white and removes background speckle.', kind: 'number', min: -20, max: 40, step: 1, default: 8 },
    {
      key: 'mode', label: 'Local average', kind: 'select', default: 'mean',
      explain: 'The plain mean weights every pixel in the window equally. The Gaussian mean weights nearby pixels more.',
      options: [{ value: 'mean', label: 'Mean' }, { value: 'gaussian', label: 'Gaussian-weighted' }],
    },
  ],
  formula: 's(x,y) = \\begin{cases} L-1 & f(x,y) > m(x,y) - C \\\\ 0 & \\text{otherwise} \\end{cases}',
  symbols: ['f: the image; m: its local mean or Gaussian-weighted mean in the window around (x, y)', 'C: the offset; T(x, y) = m(x, y) − C is the threshold at each pixel'],
  effects: {
    noise: 'In flat areas the pixel is compared with an average of almost equal values, so noise creates speckle unless C is large enough.',
    detail: 'Keeps features smaller than the window, such as text strokes.',
    edges: 'Edges are kept where contrast with the local average exceeds C.',
  },
  whenToUse: 'Use it for scanned pages and other images with uneven lighting, where one global threshold cannot work.',
  sideEffects: 'Flat regions come out as noise unless C is set. Borders follow the border handling you choose. OpenCV rounds the local mean to a whole number, so its output differs slightly.',
  python: 'out = cv2.adaptiveThreshold(img, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 15, 8)   # window 15, C = 8',
  theoryId: 'unit6/adaptive-thresholding',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const { binary } = adaptiveThreshold(input, width, height, oddSize(params.size), Number(params.C), params.mode === 'gaussian' ? 'gaussian' : 'mean', ctx.border);
  const peak = peakOf(ctx);
  return { image: Float32Array.from(binary, (v) => (v ? peak : 0)), width, height, display: 'clip', kind: 'binary' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const n = oddSize(params.size);
  const sigma = 0.3 * ((n - 1) * 0.5 - 1) + 0.8;
  const t = correlationTrace(input, w, h, x, y, params.mode === 'gaussian' ? gaussianKernel(n, sigma) : boxKernel(n), 1, ctx.border, peakOf(ctx), 4);
  const m = t.raw, C = Number(params.C);
  t.steps.pop();
  t.raw = t.input > m - C ? peakOf(ctx) : 0;
  t.steps.push(`Local ${params.mode === 'gaussian' ? 'Gaussian-weighted ' : ''}mean m = ${fmt(Number(m.toFixed(3)))}, so the local threshold is m − C = ${fmt(Number((m - C).toFixed(3)))}`, `f = ${t.input} ${t.input > m - C ? '>' : '≤'} ${fmt(Number((m - C).toFixed(3)))}, so s = ${t.raw}`);
  return t;
};
