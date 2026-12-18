import { fmt } from '../../core/trace';
import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'contrast-stretch',
  name: 'Contrast stretching',
  summary: 'Spreads the used gray range over the full range; flat images gain contrast.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [
    {
      key: 'mode', label: 'Control points', kind: 'select', default: 'auto',
      explain: 'Automatic uses the darkest and brightest pixel of this image as (r₁, r₂) and stretches them to black and white.',
      options: [{ value: 'auto', label: 'Automatic (image minimum and maximum)' }, { value: 'manual', label: 'Manual' }],
    },
    { key: 'r1', label: 'r₁ (input)', explain: 'First control point, input side. Inputs below it are scaled towards s₁.', kind: 'int', min: 0, max: 255, step: 1, default: 70, enabledWhen: { key: 'mode', equals: 'manual' } },
    { key: 's1', label: 's₁ (output)', explain: 'Output for r₁.', kind: 'int', min: 0, max: 255, step: 1, default: 0, enabledWhen: { key: 'mode', equals: 'manual' } },
    { key: 'r2', label: 'r₂ (input)', explain: 'Second control point, input side. Inputs above it are scaled towards white.', kind: 'int', min: 0, max: 255, step: 1, default: 180, enabledWhen: { key: 'mode', equals: 'manual' } },
    { key: 's2', label: 's₂ (output)', explain: 'Output for r₂.', kind: 'int', min: 0, max: 255, step: 1, default: 255, enabledWhen: { key: 'mode', equals: 'manual' } },
  ],
  formula:
    's = \\begin{cases} \\frac{s_1}{r_1}\\, r & r < r_1 \\\\ s_1 + \\frac{s_2 - s_1}{r_2 - r_1}(r - r_1) & r_1 \\le r \\le r_2 \\\\ s_2 + \\frac{(L-1) - s_2}{(L-1) - r_2}(r - r_2) & r > r_2 \\end{cases}',
  symbols: ['(r₁, s₁), (r₂, s₂): the two control points', 'r: input gray level', 's: output gray level', 'L: number of gray levels'],
  effects: {
    noise: 'Noise is stretched along with the signal, so it becomes more visible.',
    detail: 'Detail inside the stretched range gains contrast; detail outside it is compressed.',
    edges: 'Edges between values inside the stretched range become stronger.',
  },
  whenToUse: 'Use it on a low-contrast image whose values sit in a narrow band.',
  sideEffects: 'With manual points, values outside [r₁, r₂] lose contrast. It cannot make up for values that were never recorded.',
  python: 'lo, hi = img.min(), img.max()\ns = (img - lo) * 255.0 / (hi - lo)',
  theoryId: 'unit2/contrast-stretching',
};

/** Piecewise-linear map through (0,0), (r1,s1), (r2,s2), (peak,peak). */
export function stretchValue(r: number, r1: number, s1: number, r2: number, s2: number, peak: number): number {
  if (r < r1) return r1 > 0 ? (s1 / r1) * r : s1;
  if (r > r2) return r2 < peak ? s2 + ((peak - s2) / (peak - r2)) * (r - r2) : s2;
  return r2 > r1 ? s1 + ((s2 - s1) / (r2 - r1)) * (r - r1) : (s1 + s2) / 2;
}

function points(input: Float32Array, params: Params, peak: number) {
  if (params.mode === 'auto') {
    let lo = Infinity, hi = -Infinity;
    for (const v of input) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return { r1: lo, s1: 0, r2: hi, s2: peak };
  }
  let r1 = Number(params.r1), s1 = Number(params.s1), r2 = Number(params.r2), s2 = Number(params.s2);
  if (r1 > r2) [r1, s1, r2, s2] = [r2, s2, r1, s1];
  return { r1, s1, r2, s2 };
}

export const run: RunFn = (input, width, height, params, ctx) => {
  const peak = peakOf(ctx);
  const { r1, s1, r2, s2 } = points(input, params, peak);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = stretchValue(input[i], r1, s1, r2, s2, peak);
  return { image: out, width, height, display: 'clip', kind: 'gray', extras: { r1, s1, r2, s2 } };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const peak = peakOf(ctx);
  const { r1, s1, r2, s2 } = points(input, params, peak);
  const r = at(input, w, x, y);
  const raw = stretchValue(r, r1, s1, r2, s2, peak);
  const seg = r < r1 ? 'below r₁' : r > r2 ? 'above r₂' : 'between r₁ and r₂';
  return pointTrace(x, y, r, [
    `Control points: (r₁, s₁) = (${fmt(r1)}, ${fmt(s1)}), (r₂, s₂) = (${fmt(r2)}, ${fmt(s2)})${params.mode === 'auto' ? ' (from the image minimum and maximum)' : ''}`,
    `r = ${r} is ${seg}, so that segment's formula is used.`,
    `s = ${fmt(raw)}`,
  ], raw, peak);
};
