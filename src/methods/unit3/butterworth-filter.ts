import { filterFrequency } from '../../core/fft';
import { passTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'butterworth-filter',
  name: 'Butterworth filter',
  summary: 'Smooth transition at the cutoff; little ringing at low order, more at high order.',
  unit: 3,
  family: 'frequency-filters',
  input: 'gray',
  operation: 'frequency',
  params: [
    {
      key: 'type', label: 'Pass', kind: 'select', default: 'low',
      explain: 'Low-pass keeps the smooth parts and removes fine detail. High-pass is one minus the low-pass, so it keeps fine detail and removes the smooth parts.',
      options: [{ value: 'low', label: 'Low-pass' }, { value: 'high', label: 'High-pass' }],
    },
    { key: 'D0', label: 'Cutoff (D₀)', explain: 'Distance from the centre of the spectrum, in spectrum pixels, that separates kept from removed frequencies. The spectrum is the zero-padded one, as shown under the image.', kind: 'number', min: 1, max: 300, step: 1, default: 40 },
    { key: 'order', label: "Order (n)", explain: "How sharp the transition is. n = 1 is very gradual. A large n approaches the ideal filter and brings its ringing back.", kind: "int", min: 1, max: 10, step: 1, default: 2 },
  ],
  formula: 'H_{\\text{low}}(u,v) = \\frac{1}{1 + \\left[ D(u,v)/D_0 \\right]^{2n}}',
  symbols: ['D: distance of (u, v) from the centre of the spectrum', 'D₀: cutoff distance', 'H: the filter; the result is the inverse DFT of H(u, v) · F(u, v)', 'high-pass: H_high = 1 − H_low'],
  effects: {
    noise: 'Reduces noise beyond the cutoff, more gently than the ideal filter.',
    detail: 'Detail beyond the cutoff fades smoothly instead of being cut.',
    edges: 'Edges blur, with ringing that is small at order 1 or 2 and grows with the order.',
  },
  whenToUse: 'Use it for a controlled compromise between sharp cutoff and ringing.',
  sideEffects: 'The value is always 1/2 at D = D₀. Ringing becomes visible from about order 3 and grows with n.',
  python: 'H = 1 / (1 + (D / D0) ** (2 * n))',
  theoryId: 'unit3/frequency-filters',
};

export const run: RunFn = (input, width, height, params) => {
  const pass = params.type === 'high' ? 'high' : 'low';
  const { image, P, Q } = filterFrequency(input, width, height, passTransfer('butterworth', pass, Number(params.D0), Number(params.order)));
  return {
    image, width, height,
    display: pass === 'high' ? 'signed-gray' : 'clip',
    kind: 'gray',
    extras: { note: `Zero-padded to ${P} × ${Q} to avoid wraparound; D₀ is measured in that padded spectrum.${pass === 'high' ? ' A high-pass result is signed (its average is removed), so zero is drawn as mid gray.' : ''}` },
  };
};
