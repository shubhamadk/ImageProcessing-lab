import { filterFrequency } from '../../core/fft';
import { wienerTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'wiener-filter',
  name: 'Wiener filter',
  summary: 'Inverts a known blur but holds back where noise would dominate; much better than the inverse filter.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'frequency',
  restoration: true,
  params: [
    { key: 'sigma', label: 'Assumed blur (σ)', explain: 'The Gaussian blur you believe the image has. It must match the real blur.', kind: 'number', min: 0.3, max: 6, step: 0.1, default: 2 },
    { key: 'K', label: 'Noise constant (K)', explain: 'A stand-in for the noise-to-signal power ratio. K = 0 gives the inverse filter. A larger K smooths more and trusts the data less.', kind: 'number', min: 0.001, max: 0.5, step: 0.001, default: 0.01 },
  ],
  formula: '\\hat F(u,v) = \\left[\\frac{1}{H(u,v)}\\cdot\\frac{|H(u,v)|^2}{|H(u,v)|^2 + K}\\right] G(u,v)',
  symbols: ['G: DFT of the degraded image', 'H: transfer function of the blur', 'K: constant standing for the noise-to-signal ratio', 'F̂: estimate of the DFT of the clean image'],
  effects: {
    noise: 'Keeps noise from being amplified: where H is small the filter backs off.',
    detail: 'Recovers detail where the signal is strong compared with the noise.',
    edges: 'Edges are sharper than in the blurred image, with less ringing than the inverse filter.',
  },
  whenToUse: 'Use it on blurred, noisy images when the blur is known; tune K by eye.',
  sideEffects: 'A wrong blur σ gives artefacts. K is usually found by trial.',
  python: 'Hw = H / (H**2 + K)\nrestored = np.fft.ifft2(np.fft.fft2(padded) * Hw).real[:h, :w]',
  theoryId: 'unit4/degradation-restoration',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, P, Q } = filterFrequency(input, width, height, wienerTransfer(Number(params.sigma), Number(params.K)));
  return { image, width, height, display: 'clip', kind: 'gray', extras: { note: `Zero-padded to ${P} × ${Q}.` } };
};
