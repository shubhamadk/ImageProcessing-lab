import { filterFrequency } from '../../core/fft';
import { passTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'ideal-filter',
  name: 'Ideal filter',
  summary: 'Cuts all frequencies beyond a radius completely; strong ringing.',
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
  formula: 'H_{\\text{low}}(u,v) = \\begin{cases} 1 & D(u,v) \\le D_0 \\\\ 0 & D(u,v) > D_0 \\end{cases}',
  symbols: ['D: distance of (u, v) from the centre of the spectrum', 'D₀: cutoff distance', 'H: the filter; the result is the inverse DFT of H(u, v) · F(u, v)', 'high-pass: H_high = 1 − H_low'],
  effects: {
    noise: 'Removes high-frequency noise completely beyond the cutoff, but leaves ripples.',
    detail: 'Fine detail beyond the cutoff is lost, and ripples appear around what remains.',
    edges: 'Edges are blurred and surrounded by ringing: copies of the edge fading away on both sides.',
  },
  whenToUse: 'Use it to learn what a perfect cutoff does. It is rarely used in practice.',
  sideEffects: 'The sharp cutoff in frequency makes a sinc-shaped ripple in space, called ringing. Lower the cutoff and the ripples get wider and stronger.',
  python: 'H = (D <= D0).astype(float)   # D is the distance from the centre of the padded spectrum',
  theoryId: 'unit3/frequency-filters',
};

export const run: RunFn = (input, width, height, params) => {
  const pass = params.type === 'high' ? 'high' : 'low';
  const { image, P, Q } = filterFrequency(input, width, height, passTransfer('ideal', pass, Number(params.D0), 2));
  return {
    image, width, height,
    display: pass === 'high' ? 'signed-gray' : 'clip',
    kind: 'gray',
    extras: { note: `Zero-padded to ${P} × ${Q} to avoid wraparound; D₀ is measured in that padded spectrum.${pass === 'high' ? ' A high-pass result is signed (its average is removed), so zero is drawn as mid gray.' : ''}` },
  };
};
