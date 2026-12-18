import { filterFrequency } from '../../core/fft';
import { bandTransfer, type Profile } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'bandpass-filter',
  name: 'Band-pass filter',
  summary: 'Keeps only a ring of frequencies; shows detail of one size.',
  unit: 3,
  family: 'frequency-filters',
  input: 'gray',
  operation: 'frequency',
  params: [
    {
      key: 'profile', label: 'Profile', kind: 'select', default: 'gaussian',
      explain: 'Shape of the band edges. Ideal cuts sharply (and rings); Butterworth is adjustable; Gaussian is smooth and never rings.',
      options: [{ value: 'ideal', label: 'Ideal' }, { value: 'butterworth', label: 'Butterworth' }, { value: 'gaussian', label: 'Gaussian' }],
    },
    { key: 'D0', label: 'Band centre (D₀)', explain: 'Distance from the centre of the spectrum, in spectrum pixels, at the middle of the band.', kind: 'number', min: 1, max: 300, step: 1, default: 60 },
    { key: 'width', label: 'Band width (W)', explain: 'How wide the band is, in spectrum pixels.', kind: 'number', min: 1, max: 200, step: 1, default: 20 },
    { key: 'order', label: 'Butterworth order (n)', explain: 'Only used by the Butterworth profile. A larger n gives sharper band edges.', kind: 'int', min: 1, max: 10, step: 1, default: 2, enabledWhen: { key: 'profile', equals: 'butterworth' } },
  ],
  formula: 'H_{\text{reject}}(u,v) = \begin{cases} 0 & D_0 - \tfrac{W}{2} \le D \le D_0 + \tfrac{W}{2} \\ 1 & \text{otherwise} \end{cases}\;\text{(ideal)}, \qquad H_{\text{pass}} = 1 - H_{\text{reject}}',
  symbols: ['D: distance from the centre of the spectrum', 'D₀: centre of the band; W: width of the band', 'The Butterworth and Gaussian profiles replace the sharp edges with smooth ones'],
  effects: {
    noise: 'Keeps only noise inside the band.',
    detail: 'Shows only detail of the size that matches the band.',
    edges: 'Edges show up only through the part of their content inside the band.',
  },
  whenToUse: 'Use it to isolate one scale of detail, or to see what a band-reject filter removes.',
  sideEffects: 'The average (zero frequency) is removed, so the result is signed. It is one minus the band-reject filter.',
  python: 'H_reject = np.where((D >= D0 - W / 2) & (D <= D0 + W / 2), 0.0, 1.0)   # ideal\nH = H_reject if reject else 1 - H_reject',
  theoryId: 'unit3/band-filters',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, P, Q } = filterFrequency(input, width, height, bandTransfer(params.profile as Profile, 'pass', Number(params.D0), Number(params.width), Number(params.order)));
  return { image, width, height, display: 'signed-gray', kind: 'gray', extras: { note: `Zero-padded to ${P} × ${Q}; D₀ and W are measured in that padded spectrum. The average is removed, so zero is drawn as mid gray.` } };
};
