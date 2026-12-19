import { applyFrequencyFilter, scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const butterworthHighpassMethod: MethodDefinition = {
  id: 'butterworth-highpass',
  name: 'Butterworth high-pass filter (BHPF)',
  unit: 3,
  family: 'frequency-filtering',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Cutoff radius D₀',
      default: 24,
      min: 2,
      max: 160,
      step: 2,
      description: 'Half-power cutoff radius.',
    },
    {
      kind: 'number',
      key: 'orderN',
      label: 'Filter order n',
      default: 2,
      min: 1,
      max: 6,
      step: 1,
      description: 'Roll-off steepness; n = 1 or 2 balances crispness and low ringing.',
    },
    {
      kind: 'select',
      key: 'displayMode',
      label: 'Display / emphasis',
      default: 'abs-scale',
      options: [
        { value: 'abs-scale', label: 'Absolute |output| scaled to 0–255' },
        { value: 'shift-scale', label: 'Zero-centered shifted to 128' },
        { value: 'high-boost', label: 'High-frequency emphasis (1 + H_HP)' },
      ],
      description: 'View pure high-pass output or add DC + original tones (high-frequency emphasis).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const d0 = Number(params.cutoffD0 ?? 24);
    const orderN = Number(params.orderN ?? 2);
    const mode =
      params.displayMode === 'shift-scale' || params.displayMode === 'high-boost'
        ? params.displayMode
        : 'abs-scale';
    const scaling = mode === 'high-boost' ? 'clip' : mode;
    let rawOut: Float64Array = new Float64Array(0);
    let info = { paddedW: 0, paddedH: 0 };

    runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const f = applyFrequencyFilter(plane, width, height, {
        kind: 'butterworth-hp',
        cutoffD0: d0,
        orderN,
        avoidWraparound: true,
        highBoostOffset: mode === 'high-boost' ? 1 : 0,
      });
      rawOut = f.raw;
      info = { paddedW: f.paddedW, paddedH: f.paddedH };
      return rawOut;
    });

    return {
      output: scaleRawToUint8(rawOut, scaling),
      width,
      height,
      channels: 1,
      raw: rawOut,
      displayScaling: scaling,
      metadata: {
        'DFT grid': `${info.paddedW} × ${info.paddedH}`,
        'Cutoff / Order': `D₀=${d0}, n=${orderN}`,
      },
    };
  },
  formula: {
    latex: 'H_{\\text{BHP}}(u, v) = \\frac{1}{1 + \\left[ D_0 / D(u, v) \\right]^{2n}}',
    symbols: [
      { symbol: 'D_0', meaning: 'Cutoff frequency where H = 0.5' },
      { symbol: 'n', meaning: 'Filter order controlling transition sharpness' },
    ],
  },
  effects: {
    summary: 'Extracts edges and fine detail smoothly with far less ringing than the Ideal high-pass filter.',
    noise: 'Amplifies visibility of high-frequency noise relative to suppressed flat regions.',
    detail: 'Enhances crisp micro-textures cleanly.',
    edges: 'Produces clean edge responses at n = 1–2; slight ringing appears if n ≥ 4.',
  },
  whenToUse: 'Sharpening and edge isolation when a tunable transition between Gaussian and Ideal high-pass is desired.',
  sideEffects: 'Removes DC component unless high-frequency emphasis mode is chosen.',
  pythonEquivalent: `H = 1.0 / (1.0 + (D0 / np.maximum(D, 1e-6)) ** (2 * n))
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
