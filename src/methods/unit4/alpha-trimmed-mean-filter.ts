import { windowFilter } from '../../core/filter';
import { alphaTrimmed } from '../../core/restoration';
import { fmt, orderTrace } from '../../core/trace';
import { oddSize, peakOf, sizeParam } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'alpha-trimmed-mean-filter',
  name: 'Alpha-trimmed mean filter',
  summary: 'Drops the lowest and highest values, then averages the rest; copes with mixed noise.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'order-statistic',
  restoration: true,
  params: [
    sizeParam(5, 'Side of the square neighbourhood.'),
    { key: 'd', label: 'Values dropped (d)', explain: 'Total number of values removed, half from the low end and half from the high end. d = 0 is the arithmetic mean. The largest allowed d leaves only the median. It is rounded down to an even number and limited by the window size.', kind: 'int', min: 0, max: 48, step: 2, default: 6 },
  ],
  formula: 'g(x,y) = \\frac{1}{mn - d}\\sum_{(s,t) \\in S_{xy}} f_r(s,t)',
  symbols: ['S_xy: the m × n window', 'd: number of values dropped, d/2 from each end of the sorted list', 'f_r: the values that remain after dropping', 'mn: number of pixels in the window'],
  effects: {
    noise: 'Handles a mix of noise types, such as Gaussian plus salt-and-pepper, by removing the extremes first and averaging the rest.',
    detail: 'Keeps more detail than the median when d is small, and blurs more as d approaches its maximum.',
    edges: 'Edges stay fairly sharp.',
  },
  whenToUse: 'Use it when an image has both impulse and Gaussian-like noise.',
  sideEffects: 'It has two settings to choose. A d that is too small leaves spikes in; a d that is too large behaves like a median filter.',
  python: 'def alpha(x, d):\n    s = np.sort(x); t = d // 2\n    return s[t:len(s) - t].mean()\ns = scipy.ndimage.generic_filter(img.astype(float), alpha, size=5, mode="mirror", extra_arguments=(6,))',
  theoryId: 'unit4/order-restoration-filters',
};

const dFor = (p: Params, n: number) => Math.min(n * n - 1, Math.max(0, Math.round(Number(p.d)))) & ~1;

export const run: RunFn = (input, width, height, params, ctx) => {
  const n = oddSize(params.size);
  return { image: windowFilter(input, width, height, n, ctx.border, alphaTrimmed(dFor(params, n)), true), width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const n = oddSize(params.size);
  const d = dFor(params, n);
  return orderTrace(input, w, h, x, y, n, ctx.border, (s) => {
    const t = d >> 1;
    const kept = s.slice(t, s.length - t);
    const raw = kept.reduce((a, v) => a + v, 0) / kept.length;
    return { raw, text: `Drop the ${t} lowest and ${t} highest values (d = ${d}), keep ${kept.length}: ${kept.map(fmt).join(', ')}. Mean = ${fmt(raw)}` };
  }, peakOf(ctx));
};
