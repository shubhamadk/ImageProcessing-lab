import { windowFilter } from '../../core/filter';
import { contraharmonic } from '../../core/restoration';
import { fmt, orderTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'contraharmonic-mean-filter',
  name: 'Contraharmonic mean filter',
  summary: 'A mean with an order Q: positive Q removes pepper noise, negative Q removes salt noise.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'nonlinear',
  restoration: true,
  params: [
    sizeParam(3, 'Side of the square neighbourhood.'),
    { key: 'Q', label: 'Order (Q)', explain: 'Positive Q removes pepper (dark) noise. Negative Q removes salt (bright) noise. Q = 0 is the arithmetic mean and Q = −1 the harmonic mean. Using the wrong sign makes the noise worse.', kind: 'number', min: -5, max: 5, step: 0.1, default: 1.5 },
  ],
  formula: 'g(x,y) = \\frac{\\sum_{(s,t) \\in S_{xy}} f(s,t)^{Q+1}}{\\sum_{(s,t) \\in S_{xy}} f(s,t)^{Q}}',
  symbols: ['S_xy: the m × n window around (x, y)', 'f(s, t): the pixels in the window', 'Q: the order of the filter'],
  effects: {
    noise: 'With the right sign of Q it removes pepper or salt noise very well. With the wrong sign it makes the noise worse.',
    detail: 'Detail is kept better than with a plain mean, as long as Q has the right sign.',
    edges: 'Edges stay reasonably sharp.',
  },
  whenToUse: 'Use it when the noise is only salt or only pepper, and you know which. It cannot handle both at once.',
  sideEffects: 'For Q < 0 a black pixel in the window gives 0 here, since the formula divides by zero. Choosing the wrong sign of Q is the most common mistake.',
  python: 'def contra(x, Q):\n    u = x / 255.0\n    return 255 * np.sum(u ** (Q + 1)) / np.sum(u ** Q)\ns = scipy.ndimage.generic_filter(img.astype(float), contra, size=3, mode="mirror", extra_arguments=(1.5,))',
  theoryId: 'unit4/restoration-mean-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: windowFilter(input, width, height, oddSize(params.size), ctx.border, contraharmonic(Number(params.Q), peakOf(ctx))),
  width, height, display: 'clip', kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const Q = Number(params.Q);
  const peak = peakOf(ctx);
  return orderTrace(input, w, h, x, y, oddSize(params.size), ctx.border, (s) => {
    const raw = contraharmonic(Q, peak)(Float32Array.from(s));
    if (Q < 0 && s[0] <= 0) return { raw, text: `Q = ${fmt(Q)} is negative and the window holds a 0, so the denominator is infinite and the result is 0.` };
    const num = s.reduce((a, v) => a + Math.pow(v, Q + 1), 0);
    const den = s.reduce((a, v) => a + Math.pow(v, Q), 0);
    return { raw, text: `Σ v^(Q+1) / Σ v^Q with Q = ${fmt(Q)}: ${fmt(num)} / ${fmt(den)} = ${fmt(raw)}` };
  }, peak);
};
