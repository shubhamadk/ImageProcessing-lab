import { filterFrequency } from '../../core/fft';
import { inverseTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'inverse-filter',
  name: 'Inverse filter',
  summary: 'Divides by the blur’s transfer function inside a radius; sharpens a known blur but boosts noise.',
  unit: 4,
  family: 'restoration',
  input: 'gray',
  operation: 'frequency',
  restoration: true,
  params: [
    { key: 'sigma', label: 'Assumed blur (σ)', explain: 'The Gaussian blur you believe the image has. It must match the real blur, or the result is wrong.', kind: 'number', min: 0.3, max: 6, step: 0.1, default: 2 },
    { key: 'cutoff', label: 'Cutoff radius', explain: 'Fraction of the highest frequency (1 = Nyquist) inside which the division is done. Outside it the output is set to zero. Where H is tiny, division amplifies noise enormously, so keep this small.', kind: 'number', min: 0.02, max: 1, step: 0.01, default: 0.15 },
  ],
  formula: '\\hat F(u,v) = \\frac{G(u,v)}{H(u,v)} \\;\\; (D \\le D_c), \\qquad \\hat F = 0 \\;\\; (D > D_c)',
  symbols: ['G: DFT of the degraded image', 'H: transfer function of the blur', 'F̂: estimate of the DFT of the clean image', 'D_c: cutoff radius'],
  effects: {
    noise: 'Greatly amplifies noise where H is small. This is the filter’s main weakness.',
    detail: 'Recovers detail that the blur reduced, but only inside the cutoff radius.',
    edges: 'Edges become sharper, with ringing from the cutoff.',
  },
  whenToUse: 'Use it on a clean (noise-free) blurred image with a known blur, or to see why Wiener filtering is needed.',
  sideEffects: 'With even a little noise, a cutoff that is too large fills the picture with noise. The zero outside the cutoff makes the image blurry and may cause ringing.',
  python: 'f_ = np.hypot(U / P, V / Q) / 0.5\nHinv = np.where(f_ <= cutoff, 1 / H, 0.0)\nrestored = np.fft.ifft2(np.fft.fft2(padded) * Hinv).real[:h, :w]',
  theoryId: 'unit4/degradation-restoration',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, P, Q } = filterFrequency(input, width, height, inverseTransfer(Number(params.sigma), Number(params.cutoff)));
  return { image, width, height, display: 'clip', kind: 'gray', extras: { note: `Zero-padded to ${P} × ${Q}. The cutoff is a fraction of the Nyquist frequency.` } };
};
