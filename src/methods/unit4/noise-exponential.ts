import { addField, exponentialField, rng } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-exponential',
  name: 'Exponential noise',
  summary: 'Adds noise that is mostly small, with occasional large values.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: "a", label: "Rate (a)", explain: "Larger a means weaker noise. The mean noise is 1 / a.", kind: "number", min: 0.01, max: 0.2, step: 0.005, default: 0.04 },
    seedParam,
  ],
  formula: 'p(z) = a\\, e^{-a z} \\;\\; (z \\ge 0)',
  symbols: ['z: noise value (z ≥ 0)', 'a: rate; mean = 1 / a'],
  effects: {
    noise: 'Most pixels change little; a few brighten a lot, and the image drifts brighter.',
    detail: 'Fine detail is hidden by sparse bright speckles.',
    edges: 'Edges stay visible, but with bright speckles around them.',
  },
  whenToUse: 'Use it to model laser imaging noise, and as a special case of Erlang noise.',
  sideEffects: 'Always brightens, so the average gray level rises by 1 / a.',
  python: 'n = rng.exponential(1 / a, img.shape)\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (n: number, w: number, h: number, p: Params): Float32Array => {
  const rand = rng(Number(p.seed));
  void w; void h;
  return exponentialField(n, Number(p.a), rand);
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
