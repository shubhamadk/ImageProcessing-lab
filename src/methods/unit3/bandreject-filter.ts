import { filterFrequency } from '../../core/fft';
import { bandTransfer, type Profile } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'bandreject-filter',
  name: 'Band-reject filter',
  summary: 'Removes a ring of frequencies; good against periodic noise.',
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
    noise: 'Removes noise whose frequency lies in the band; other noise is untouched.',
    detail: 'Detail whose frequency lies in the band is lost; the rest is kept.',
    edges: 'Edges are kept except for the part of their frequency content inside the band.',
  },
  whenToUse: 'Use it when the spectrum shows a ring or pair of spikes at a known distance, as for periodic interference.',
  sideEffects: 'A band that is too wide removes real texture. An ideal band can ring.',
  python: 'H_reject = np.where((D >= D0 - W / 2) & (D <= D0 + W / 2), 0.0, 1.0)   # ideal\nH = H_reject if reject else 1 - H_reject',
  theoryId: 'unit3/band-filters',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, P, Q } = filterFrequency(input, width, height, bandTransfer(params.profile as Profile, 'reject', Number(params.D0), Number(params.width), Number(params.order)));
  return { image, width, height, display: 'clip', kind: 'gray', extras: { note: `Zero-padded to ${P} × ${Q}; D₀ and W are measured in that padded spectrum.` } };
};
