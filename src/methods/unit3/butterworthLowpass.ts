import { applyFrequencyFilter } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const butterworthLowpassMethod: MethodDefinition = {
  id: 'butterworth-lowpass',
  name: 'Butterworth low-pass filter (BLPF)',
  unit: 3,
  family: 'frequency-filtering',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Cutoff radius D₀',
      default: 36,
      min: 4,
      max: 200,
      step: 2,
      description: 'Frequency radius where H(D₀) = 0.5 (-3 dB).',
    },
    {
      kind: 'number',
      key: 'orderN',
      label: 'Filter order n',
      default: 2,
      min: 1,
      max: 8,
      step: 1,
      description: 'Low n (1–2) gives smooth ringing-free blur; higher n approaches Ideal LPF with increasing ringing.',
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
    const n = Number(params.orderN ?? 2);
    const avoidWraparound = params.avoidWraparound !== false;
    let info = { paddedW: 0, paddedH: 0 };

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const f = applyFrequencyFilter(plane, width, height, {
        kind: 'butterworth-lp',
        cutoffD0: d0,
        orderN: n,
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
        'Cutoff / Order': `D₀=${d0}, n=${n}`,
      },
    };
  },
  formula: {
    latex: 'H(u, v) = \\frac{1}{1 + \\left[ D(u, v) / D_0 \\right]^{2n}}',
    symbols: [
      { symbol: 'D_0', meaning: 'Cutoff frequency where gain drops to 0.5' },
      { symbol: 'n', meaning: 'Filter order controlling transition roll-off and ringing' },
    ],
  },
  effects: {
    summary: 'Provides tunable smooth transition between Gaussian-like blurring (n=1) and sharp-cutoff ringing (n ≥ 4).',
    noise: 'Attenuates high-frequency random noise progressively beyond D₀.',
    detail: 'Blurs fine textures smoothly without hard frequency truncation at n = 1 or 2.',
    edges: 'Minimal ringing at n ≤ 2; noticeable ringing emerges for n ≥ 4.',
  },
  whenToUse: 'Frequency smoothing when you want adjustable roll-off steepness between Gaussian and Ideal cutoffs.',
  sideEffects: 'Higher orders (n ≥ 4) introduce edge ringing.',
  pythonEquivalent: `H = 1.0 / (1.0 + (D / D0) ** (2 * n))
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
