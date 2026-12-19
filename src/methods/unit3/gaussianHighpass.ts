import { applyFrequencyFilter, scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const gaussianHighpassMethod: MethodDefinition = {
  id: 'gaussian-highpass',
  name: 'Gaussian high-pass filter (GHPF)',
  unit: 3,
  family: 'frequency-filtering',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Spread / cutoff D₀',
      default: 24,
      min: 2,
      max: 160,
      step: 2,
      description: 'Bandwidth of attenuated low frequencies.',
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
      description: 'Inspect pure high-pass edges or add original low frequencies back for sharpening.',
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
        kind: 'gaussian-hp',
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
        'Spread D₀': d0,
      },
    };
  },
  formula: {
    latex: 'H_{\\text{GHP}}(u, v) = 1 - e^{-D(u, v)^2 / (2 D_0^2)}',
    symbols: [
      { symbol: 'D_0', meaning: 'Cutoff spread controlling how wide low-frequency illumination is suppressed' },
    ],
  },
  effects: {
    summary: 'Cleanest ringing-free frequency high-pass filter; smooth transition keeps edge halos smooth.',
    noise: 'Retains high-frequency noise while suppressing smooth shading.',
    detail: 'Enhances fine surface texture evenly across orientations.',
    edges: 'Produces crisp ringing-free edge boundaries.',
  },
  whenToUse: 'Sharpening, high-frequency emphasis, or illumination flattening without ringing artifacts.',
  sideEffects: 'Gradual roll-off attenuates slightly more mid-frequencies near D₀ than high-order Butterworth.',
  pythonEquivalent: `H = 1.0 - np.exp(-(D ** 2) / (2.0 * D0 ** 2))
out = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))`,
  theoryId: 'unit3-frequency-filters',
};
