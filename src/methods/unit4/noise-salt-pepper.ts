import { rng, saltPepper } from '../../core/noise';
import { fmt } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-salt-pepper',
  name: 'Salt-and-pepper noise',
  summary: 'Sets random pixels to pure black or pure white.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: 'ps', label: 'Salt probability (Pₛ)', explain: 'Chance that a pixel becomes white.', kind: 'number', min: 0, max: 0.5, step: 0.005, default: 0.05 },
    { key: 'pp', label: 'Pepper probability (Pₚ)', explain: 'Chance that a pixel becomes black.', kind: 'number', min: 0, max: 0.5, step: 0.005, default: 0.05 },
    seedParam,
  ],
  formula: 'p(z) = \\begin{cases} P_s & z = L - 1 \\\\ P_p & z = 0 \\\\ 1 - P_s - P_p & z = \\text{unchanged} \\end{cases}',
  symbols: ['Pₛ: probability of a white (salt) pixel', 'Pₚ: probability of a black (pepper) pixel', 'L − 1: white level'],
  effects: {
    noise: 'Replaces random pixels with the extreme values; the other pixels are untouched.',
    detail: 'Detail between the spikes is intact; the spikes cover it where they land.',
    edges: 'Edges are intact except where a spike lands on them.',
  },
  whenToUse: 'Use it to model transmission errors and faulty sensor pixels, and to test median-type filters.',
  sideEffects: 'Because the damaged pixels are replaced, not shifted, a median filter can remove them completely, while a mean filter cannot.',
  python: 'u = rng.random(img.shape)\ns = img.copy(); s[u < pp] = 0; s[(u >= pp) & (u < pp + ps)] = 255',
  theoryId: 'unit4/noise-models',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: saltPepper(input, Number(params.ps), Number(params.pp), peakOf(ctx), rng(Number(params.seed))),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const rand = rng(Number(params.seed));
  const idx = y * w + x;
  let u = 0;
  for (let i = 0; i <= idx; i++) u = rand();
  const pp = Number(params.pp), ps = Number(params.ps);
  const v = input[idx];
  const raw = u < pp ? 0 : u < pp + ps ? peakOf(ctx) : v;
  return {
    x, y, input: v,
    steps: [
      `Random number for this pixel (seed ${params.seed}): u = ${fmt(u)}`,
      u < pp ? `u < Pₚ = ${fmt(pp)}, so the pixel becomes black (0)` : u < pp + ps ? `Pₚ ≤ u < Pₚ + Pₛ = ${fmt(pp + ps)}, so the pixel becomes white (${peakOf(ctx)})` : `u ≥ Pₚ + Pₛ = ${fmt(pp + ps)}, so the pixel is unchanged: ${v}`,
    ],
    raw,
  };
};
