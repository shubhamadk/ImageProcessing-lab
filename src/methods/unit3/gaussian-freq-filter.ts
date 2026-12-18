import { filterFrequency } from '../../core/fft';
import { passTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'gaussian-freq-filter',
  name: 'Gaussian filter (frequency domain)',
  summary: 'Smooth bell-shaped cutoff; no ringing at all.',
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

  ],
  formula: 'H_{\\text{low}}(u,v) = e^{-D^2(u,v) / 2D_0^2}',
  symbols: ['D: distance of (u, v) from the centre of the spectrum', 'D₀: cutoff distance', 'H: the filter; the result is the inverse DFT of H(u, v) · F(u, v)', 'high-pass: H_high = 1 − H_low'],
  effects: {
    noise: 'Reduces noise beyond the cutoff smoothly.',
    detail: 'Detail fades smoothly; there are no ripples.',
    edges: 'Edges blur without ringing, like a spatial Gaussian blur.',
  },
  whenToUse: 'Use it when ringing must be avoided. A Gaussian in frequency is also a Gaussian in space, so it equals a Gaussian blur.',
  sideEffects: 'It removes the sharpest cutoff, so it blurs more than the ideal filter for the same D₀, but never rings.',
  python: 'H = np.exp(-D**2 / (2 * D0**2))',
  theoryId: 'unit3/frequency-filters',
};

export const run: RunFn = (input, width, height, params) => {
  const pass = params.type === 'high' ? 'high' : 'low';
  const { image, P, Q } = filterFrequency(input, width, height, passTransfer('gaussian', pass, Number(params.D0), 2));
  return {
    image, width, height,
    display: pass === 'high' ? 'signed-gray' : 'clip',
    kind: 'gray',
    extras: { note: `Zero-padded to ${P} × ${Q} to avoid wraparound; D₀ is measured in that padded spectrum.${pass === 'high' ? ' A high-pass result is signed (its average is removed), so zero is drawn as mid gray.' : ''}` },
  };
};
