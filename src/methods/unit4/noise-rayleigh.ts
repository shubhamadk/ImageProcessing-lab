import { addField, rayleighField, rng } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-rayleigh',
  name: 'Rayleigh noise',
  summary: 'Adds skewed noise that is never below a, with a long bright tail.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: "a", label: "Offset (a)", explain: "Smallest possible noise value.", kind: "number", min: 0, max: 50, step: 1, default: 0 },
    { key: "b", label: "Scale (b)", explain: "Controls the spread. Larger b gives stronger noise. The mean noise is a + √(πb/4).", kind: "number", min: 100, max: 6000, step: 50, default: 1500 },
    seedParam,
  ],
  formula: 'p(z) = \\frac{2}{b}(z - a)\\, e^{-(z-a)^2 / b} \\;\\; (z \\ge a)',
  symbols: ['z: noise value (z ≥ a)', 'a: offset', 'b: scale; mean = a + √(πb/4)'],
  effects: {
    noise: 'Adds a mostly positive, skewed noise, which also brightens the image on average.',
    detail: 'Detail is hidden under a bright haze.',
    edges: 'Edges stay visible, but the whole image drifts brighter.',
  },
  whenToUse: 'Use it to model noise in range imaging and some radar or ultrasound images.',
  sideEffects: 'Because the mean is above zero, the image gets brighter as well as noisy.',
  python: 'n = a + np.sqrt(-b * np.log(1 - rng.random(img.shape)))\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (n: number, w: number, h: number, p: Params): Float32Array => {
  const rand = rng(Number(p.seed));
  void w; void h;
  return rayleighField(n, Number(p.a), Number(p.b), rand);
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
