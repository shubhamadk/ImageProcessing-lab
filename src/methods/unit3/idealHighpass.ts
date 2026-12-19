import { applyFrequencyFilter, scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const idealHighpassMethod: MethodDefinition = {
  id: 'ideal-highpass',
  name: 'Ideal high-pass filter (IHPF)',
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
      description: 'Frequencies inside D₀ are blocked (unless offset > 0 for high-emphasis).',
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
      description: 'View pure high-pass edges or add original luminance (high-frequency emphasis).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const d0 = Number(params.cutoffD0 ?? 24);
    const mode =
      params.displayMode === 'shift-scale' || params.displayMode === 'high-boost'
        ? params.displayMode
        : 'abs-scale';
    const scaling = mode === 'high-boost' ? 'clip' : mode;
    let rawOut: Float64Array = new Float64Array(0);
    let info = { paddedW: 0, paddedH: 0 };

    runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const f = applyFrequencyFilter(plane, width, height, {
        kind: 'ideal-hp',
        cutoffD0: d0,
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
        'Cutoff D₀': d0,
      },
    };
  },
  formula: {
    latex: 'H_{\\text{IHP}}(u, v) = 1 - H_{\\text{ILP}}(u, v) = \\begin{cases} 0 & D(u, v) \\le D_0 \\\\ 1 & D(u, v) > D_0 \\end{cases}',
    symbols: [
      { symbol: 'D_0', meaning: 'Hard cutoff radius removing DC and low frequencies' },
    ],
  },
  effects: {
    summary: 'Passes sharp edges and noise above D₀ while zeroing smooth illumination; shows severe edge ringing.',
    noise: 'Passes high-frequency noise unaltered.',
    detail: 'Isolates thin lines and textures cleanly.',
    edges: 'Strongly outlines edges accompanied by double/triple ringing fringes.',
  },
  whenToUse: 'Illustrating edge-ringing tradeoffs; choose Butterworth or Gaussian high-pass for cleaner sharpening.',
  sideEffects: 'Severe ringing halos along strong edges and complete loss of DC background brightness unless emphasized.',
  pythonEquivalent: `H = (D > D0).astype(float)
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
