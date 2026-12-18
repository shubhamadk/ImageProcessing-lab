import { addField, erlangField, rng } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-erlang',
  name: 'Erlang (gamma) noise',
  summary: 'Adds noise with a hump-shaped distribution that is never negative.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: "a", label: "Rate (a)", explain: "Larger a means weaker noise. The mean noise is b / a.", kind: "number", min: 0.02, max: 1, step: 0.01, default: 0.2 },
    { key: "b", label: "Shape (b)", explain: "Whole number of exponentials added together. b = 1 is exponential noise; larger b looks more bell-shaped.", kind: "int", min: 1, max: 10, step: 1, default: 4 },
    seedParam,
  ],
  formula: 'p(z) = \\frac{a^b z^{b-1}}{(b-1)!}\\, e^{-a z} \\;\\; (z \\ge 0)',
  symbols: ['z: noise value (z ≥ 0)', 'a: rate', 'b: shape, a positive whole number; mean = b / a'],
  effects: {
    noise: 'Adds positive noise that is zero-skewed for small b and nearly bell-shaped for large b; it brightens the image.',
    detail: 'Detail is hidden under a brighter, grainy veil.',
    edges: 'Edges stay visible, with a raised brightness.',
  },
  whenToUse: 'Use it to model laser imaging noise and low-light sensor behaviour.',
  sideEffects: 'Always brightens, by b / a on average.',
  python: 'n = rng.gamma(b, 1 / a, img.shape)\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (n: number, w: number, h: number, p: Params): Float32Array => {
  const rand = rng(Number(p.seed));
  void w; void h;
  return erlangField(n, Number(p.a), Math.max(1, Math.round(Number(p.b))), rand);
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
