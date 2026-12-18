import { otsuOf } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'otsu-threshold',
  name: 'Otsu’s threshold',
  summary: 'Picks the threshold that best separates the histogram into two classes.',
  unit: 6,
  family: 'thresholding',
  input: 'gray',
  params: [],
  formula: '\\sigma_B^2(t) = \\omega_0(t)\\,\\omega_1(t)\\,\\big[\\mu_0(t) - \\mu_1(t)\\big]^2, \\qquad t^* = \\arg\\max_t \\sigma_B^2(t), \\qquad s = \\begin{cases} L-1 & r > t^* \\\\ 0 & r \\le t^* \\end{cases}',
  symbols: ['t: a candidate threshold; class 0 holds the levels ≤ t, class 1 the levels above', 'ω₀, ω₁: the fractions of pixels in each class', 'μ₀, μ₁: the mean gray levels of each class', 'σ_B²: between-class variance, which Otsu maximises'],
  effects: {
    noise: 'Noise blurs the two histogram peaks together, which makes the choice less reliable; smooth first.',
    detail: 'All gray detail is lost; the result is two classes.',
    edges: 'Edges become sharp steps between the classes.',
  },
  whenToUse: 'Use it for a good automatic global threshold when the histogram has two peaks and the lighting is even.',
  sideEffects: 'It fails under uneven lighting and when the classes differ greatly in size. In the lab, foreground is r > t*.',
  python: 'from skimage.filters import threshold_otsu\nt = threshold_otsu(img)\nbinary = img > t',
  theoryId: 'unit6/global-otsu-thresholding',
};

export const run: RunFn = (input, width, height, _p, ctx) => {
  const { t, variance } = otsuOf(input, ctx.levels);
  const peak = peakOf(ctx);
  return { image: Float32Array.from(input, (v) => (Math.round(v) > t ? peak : 0)), width, height, display: 'clip', kind: 'binary', extras: { note: `t* = ${t}: levels up to ${t} go to class 0 (black), the rest to class 1 (white). Between-class variance at t* is ${fmt(Number(variance[t].toFixed(2)))}.`, t } };
};

export const trace: TraceFn = (input, w, _h, x, y, _p, ctx) => {
  const { t, variance } = otsuOf(input, ctx.levels);
  const r = at(input, w, x, y);
  const raw = Math.round(r) > t ? peakOf(ctx) : 0;
  return pointTrace(x, y, r, [`Otsu's method chose t* = ${t}, where the between-class variance ${fmt(Number(variance[t].toFixed(2)))} is largest.`, `r = ${r} ${Math.round(r) > t ? '>' : '≤'} ${t}, so s = ${raw}`], raw, peakOf(ctx));
};
