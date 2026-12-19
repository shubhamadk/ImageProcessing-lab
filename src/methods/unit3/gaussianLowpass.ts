import { applyFrequencyFilter } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const gaussianLowpassMethod: MethodDefinition = {
  id: 'gaussian-lowpass',
  name: 'Gaussian low-pass filter (GLPF)',
  unit: 3,
  family: 'frequency-filtering',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Spread / cutoff D₀',
      default: 36,
      min: 4,
      max: 200,
      step: 2,
      description: 'Standard deviation in frequency space (H(D₀) = e^-0.5 ≈ 0.607).',
    },
    {
      kind: 'boolean',
      key: 'avoidWraparound',
      label: 'Zero-pad (2M × 2N)',
      default: true,
      description: 'Pad before FFT to avoid wraparound edge artifacts.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const d0 = Number(params.cutoffD0 ?? 36);
    const avoidWraparound = params.avoidWraparound !== false;
    let info = { paddedW: 0, paddedH: 0 };

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const f = applyFrequencyFilter(plane, width, height, {
        kind: 'gaussian-lp',
        cutoffD0: d0,
        avoidWraparound,
      });
      info = { paddedW: f.paddedW, paddedH: f.paddedH };
      return f.raw;
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'DFT grid': `${info.paddedW} × ${info.paddedH}`,
        'Spread D₀': d0,
      },
    };
  },
  formula: {
    latex: 'H(u, v) = e^{-D(u, v)^2 / (2 D_0^2)}',
    symbols: [
      { symbol: 'D_0', meaning: 'Frequency spread parameter where H(D₀) ≈ 0.607' },
    ],
  },
  effects: {
    summary: 'Smooth frequency-domain blurring with mathematically zero ringing because a Gaussian’s inverse FT is also Gaussian.',
    noise: 'Reduces additive high-frequency noise gently and isotropically.',
    detail: 'Softens fine detail progressively without false ripples.',
    edges: 'Widens step edges monotonically with zero overshoot or ringing.',
  },
  whenToUse: 'Clean frequency-domain smoothing or anti-aliasing whenever zero ringing is required.',
  sideEffects: 'Leaves slightly more very-high-frequency blur for a given D₀ than same-cutoff Butterworth n = 2.',
  pythonEquivalent: `H = np.exp(-(D ** 2) / (2.0 * D0 ** 2))
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
