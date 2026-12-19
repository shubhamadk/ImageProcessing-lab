import { applyFrequencyFilter } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const idealLowpassMethod: MethodDefinition = {
  id: 'ideal-lowpass',
  name: 'Ideal low-pass filter (ILPF)',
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
      description: 'Brick-wall cutoff radius in frequency units proportional to image width.',
    },
    {
      kind: 'boolean',
      key: 'avoidWraparound',
      label: 'Zero-pad (2M × 2N) to avoid wraparound',
      default: true,
      description: 'Pads before 2-D FFT to eliminate cyclic wraparound blur; turn off to compare wraparound artifacts.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const d0 = Number(params.cutoffD0 ?? 36);
    const avoidWraparound = params.avoidWraparound !== false;
    let info = { paddedW: 0, paddedH: 0, cutoffScaled: 0 };

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const f = applyFrequencyFilter(plane, width, height, {
        kind: 'ideal-lp',
        cutoffD0: d0,
        avoidWraparound,
      });
      info = { paddedW: f.paddedW, paddedH: f.paddedH, cutoffScaled: f.cutoffScaled };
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
        'Effective padded D₀': info.cutoffScaled.toFixed(1),
      },
    };
  },
  formula: {
    latex: 'H(u, v) = \\begin{cases} 1 & \\text{if } D(u, v) \\le D_0 \\\\ 0 & \\text{if } D(u, v) > D_0 \\end{cases}',
    symbols: [
      { symbol: 'D(u,v)', meaning: 'Euclidean distance from frequency center (P/2, Q/2)' },
      { symbol: 'D_0', meaning: 'Hard cutoff radius passing all lower frequencies with gain 1' },
    ],
  },
  effects: {
    summary: 'Hard-cuts all frequencies beyond D₀, strongly blurring the image and producing concentric ringing ripples.',
    noise: 'Removes high-frequency noise completely above D₀.',
    detail: 'Strips fine textures cleanly once their fundamental frequency exceeds D₀.',
    edges: 'Produces prominent Gibbs ringing (oscillating halos parallel to sharp edges).',
  },
  whenToUse: 'Demonstrating why brick-wall frequency cutoffs cause spatial sinc ringing; prefer Gaussian or Butterworth in practice.',
  sideEffects: 'Strong ringing artifacts around sharp high-contrast edges.',
  pythonEquivalent: `H = (D <= D0).astype(float)
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
