import { iterativeThreshold } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'global-threshold',
  name: 'Global threshold (iterative)',
  summary: 'Finds one threshold by repeatedly averaging the two group means until it stops moving.',
  unit: 6,
  family: 'thresholding',
  input: 'gray',
  params: [{ key: 'eps', label: 'Stop when the change is below', explain: 'The threshold is improved until it moves by less than this many gray levels.', kind: 'number', min: 0.01, max: 5, step: 0.01, default: 0.5 }],
  formula: 'T_{k+1} = \\tfrac12\\left(\\mu_1(T_k) + \\mu_2(T_k)\\right), \\qquad s = \\begin{cases} L-1 & r > T \\\\ 0 & r \\le T \\end{cases}',
  symbols: ['T₀: the mean gray level of the image', 'μ₁, μ₂: the mean gray levels of the pixels above and below T_k', 'The loop stops when |T_{k+1} − T_k| < ε'],
  effects: {
    noise: 'Noise near the threshold flips pixels, giving speckle; smooth first.',
    detail: 'All gray detail is lost; one cut-off decides everything.',
    edges: 'Edges between regions on opposite sides of T become sharp steps.',
  },
  whenToUse: 'Use it when the histogram has two clear groups and the lighting is even.',
  sideEffects: 'It fails under uneven light or when one group is much larger than the other. Foreground is r > T.',
  python: 'T = img.mean()\nwhile True:\n    T_new = (img[img > T].mean() + img[img <= T].mean()) / 2\n    if abs(T_new - T) < eps: break\n    T = T_new',
  theoryId: 'unit6/global-otsu-thresholding',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const { T, iterations } = iterativeThreshold(input, Number(params.eps));
  const peak = peakOf(ctx);
  return { image: Float32Array.from(input, (v) => (v > T ? peak : 0)), width, height, display: 'clip', kind: 'binary', extras: { note: `T = ${fmt(Number(T.toFixed(2)))} after ${iterations} iteration${iterations === 1 ? '' : 's'}.`, T } };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const { T } = iterativeThreshold(input, Number(params.eps));
  const r = at(input, w, x, y);
  const raw = r > T ? peakOf(ctx) : 0;
  void h;
  return pointTrace(x, y, r, [`The iterative method gave T = ${fmt(Number(T.toFixed(3)))} for the whole image.`, `r = ${r} ${r > T ? '>' : '≤'} T, so s = ${raw}`], raw, peakOf(ctx));
};
