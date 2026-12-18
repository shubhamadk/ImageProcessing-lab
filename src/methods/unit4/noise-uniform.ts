import { addField, uniformField, rng } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-uniform',
  name: 'Uniform noise',
  summary: 'Adds noise that is equally likely to be any value in a range.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: "a", label: "Lowest value (a)", explain: "Smallest noise value.", kind: "number", min: -100, max: 0, step: 1, default: -40 },
    { key: "b", label: "Highest value (b)", explain: "Largest noise value.", kind: "number", min: 0, max: 100, step: 1, default: 40 },
    seedParam,
  ],
  formula: 'p(z) = \\frac{1}{b - a} \\;\\; (a \\le z \\le b)',
  symbols: ['z: noise value', 'a, b: lowest and highest noise values'],
  effects: {
    noise: 'Every pixel moves by a random amount between a and b, with no values more likely than others.',
    detail: 'Fine detail is hidden when the range is wide.',
    edges: 'Edges stay visible but look grainy.',
  },
  whenToUse: 'Use it to model quantization error and to test filters on bounded noise.',
  sideEffects: 'Because it is bounded, the damage is limited to [a, b].',
  python: 'n = rng.uniform(a, b, img.shape)\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (n: number, w: number, h: number, p: Params): Float32Array => {
  const rand = rng(Number(p.seed));
  void w; void h;
  return uniformField(n, Number(p.a), Number(p.b), rand);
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
