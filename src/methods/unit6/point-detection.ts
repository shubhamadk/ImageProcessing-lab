import { correlate } from '../../core/filter';
import { correlationTrace, fmt } from '../../core/trace';
import { POINT_KERNEL } from '../../core/segmentation';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'point-detection',
  name: 'Point detection',
  summary: 'Marks isolated pixels that differ sharply from all eight neighbours.',
  unit: 6,
  family: 'detection',
  input: 'gray',
  operation: 'correlation',
  params: [
    { key: 'percent', label: 'Threshold (% of the largest response)', explain: 'A pixel is marked when |R| is at least this percentage of the largest |R| in the image.', kind: 'number', min: 10, max: 100, step: 1, default: 90 },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'points',
      explain: 'Detected points as black and white, or the absolute response |R| scaled for display.',
      options: [{ value: 'points', label: 'Detected points' }, { value: 'response', label: 'Response |R|' }],
    },
  ],
  formula: 'R = \\sum_{i=1}^{9} w_i z_i, \\qquad |R| \\ge T',
  symbols: ['w: the 3 × 3 kernel with 8 in the centre and −1 around it (weights sum to 0)', 'z: the nine gray levels under the kernel', 'R: response; T: threshold, here a percentage of the largest |R|'],
  effects: {
    noise: 'Noise pixels look exactly like the points this method is built to find, so it detects them too.',
    detail: 'Responds to any small bright or dark dot, and to the tips of lines.',
    edges: 'Straight edges give a response along them but weaker than isolated dots, so a high threshold ignores them.',
  },
  whenToUse: 'Use it to find isolated defects or dots in an otherwise smooth region, such as a speck on a plain background.',
  sideEffects: 'The kernel sums to zero, so flat areas give 0. It cannot tell noise from a real point.',
  python: 'k = np.array([[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]], np.float32)\nR = cv2.filter2D(img.astype(np.float32), -1, k, borderType=cv2.BORDER_REFLECT_101)\npoints = np.abs(R) >= 0.9 * np.abs(R).max()',
  theoryId: 'unit6/point-line-detection',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const R = correlate(input, width, height, POINT_KERNEL, ctx.border);
  const A = Float32Array.from(R, Math.abs);
  const max = A.reduce((m, v) => Math.max(m, v), 0);
  const T = (Number(params.percent) / 100) * max;
  if (params.show === 'response') return { image: A, width, height, display: 'abs-minmax', kind: 'gray', extras: { note: `Largest |R| = ${fmt(max)}.` } };
  const out = Float32Array.from(A, (v) => (max > 0 && v >= T ? peakOf(ctx) : 0));
  return { image: out, width, height, display: 'clip', kind: 'binary', extras: { note: `T = ${fmt(Number(T.toFixed(2)))} (${params.percent}% of the largest |R| = ${fmt(Number(max.toFixed(2)))}). ${out.reduce((a, v) => a + (v ? 1 : 0), 0)} pixels marked.` } };
};

export const trace: TraceFn = (input, w, h, x, y, _p, ctx) => {
  const t = correlationTrace(input, w, h, x, y, POINT_KERNEL, 1, ctx.border, peakOf(ctx));
  t.steps.pop();
  t.steps.push(`R = ${fmt(t.raw)}, |R| = ${fmt(Math.abs(t.raw))}. The pixel is marked when |R| reaches the threshold T.`);
  t.raw = Math.abs(t.raw);
  return t;
};
