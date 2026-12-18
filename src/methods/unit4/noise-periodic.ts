import { addField, periodicField } from '../../core/noise';
import { fmt, roundClipStep } from '../../core/trace';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'noise-periodic',
  name: 'Periodic noise',
  summary: 'Adds a regular stripe pattern, like interference from electrical equipment.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  params: [
    { key: 'amplitude', label: 'Amplitude (A)', explain: 'Height of the stripes in gray levels.', kind: 'number', min: 1, max: 100, step: 1, default: 30 },
    { key: 'u0', label: 'Cycles across (u₀)', explain: 'How many stripe cycles fit across the width of the image.', kind: 'int', min: 0, max: 100, step: 1, default: 24 },
    { key: 'v0', label: 'Cycles down (v₀)', explain: 'How many stripe cycles fit down the height of the image.', kind: 'int', min: 0, max: 100, step: 1, default: 0 },
    { ...seedParam, explain: 'Not used: periodic noise is fully determined by A, u₀ and v₀. Kept so every noise model has the same controls.' },
  ],
  formula: 'n(x, y) = A \\sin\\!\\left(2\\pi\\left(\\frac{u_0 x}{M} + \\frac{v_0 y}{N}\\right)\\right)',
  symbols: ['A: amplitude', 'u₀, v₀: cycles across the width and down the height', 'M, N: image width and height'],
  effects: {
    noise: 'Adds a regular pattern. In the Fourier spectrum it appears as a pair of bright spikes.',
    detail: 'Detail is overlaid with stripes but is still there.',
    edges: 'Edges are intact, with the stripes drawn across them.',
  },
  whenToUse: 'Use it to practise removing interference with notch or band-reject filters in the frequency domain.',
  sideEffects: 'Spatial smoothing removes it only by blurring everything; frequency-domain filters are the right tool.',
  python: 'y, x = np.mgrid[0:H, 0:W]\nn = A * np.sin(2 * np.pi * (u0 * x / W + v0 * y / H))\ns = np.clip(np.rint(img + n), 0, 255)',
  theoryId: 'unit4/noise-models',
};

const field = (w: number, h: number, p: Params) => periodicField(w, h, Number(p.amplitude), Number(p.u0), Number(p.v0));

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: addField(input, field(width, height, params), peakOf(ctx)),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const v = input[y * w + x];
  const n = Number(params.amplitude) * Math.sin(2 * Math.PI * ((Number(params.u0) * x) / w + (Number(params.v0) * y) / h));
  return {
    x, y, input: v,
    steps: [`n = A·sin(2π(u₀x/M + v₀y/N)) = ${fmt(Number(params.amplitude))} × sin(2π(${params.u0}×${x}/${w} + ${params.v0}×${y}/${h})) = ${fmt(n)}`, `f + n = ${v} + ${fmt(n)} = ${fmt(v + n)}`, roundClipStep(v + n, peakOf(ctx))],
    raw: v + n,
  };
};
