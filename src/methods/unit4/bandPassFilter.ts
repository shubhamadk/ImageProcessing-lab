import { applyFrequencyFilter, scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const bandPassFilterMethod: MethodDefinition = {
  id: 'band-pass-filter',
  name: 'Band-pass filter',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'select',
      key: 'shape',
      label: 'Filter shape',
      default: 'butterworth',
      options: [
        { value: 'ideal', label: 'Ideal' },
        { value: 'butterworth', label: 'Butterworth' },
        { value: 'gaussian', label: 'Gaussian' },
      ],
      description: 'Complement of the corresponding band-reject filter: H_BP = 1 - H_BR.',
    },
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Center radius D₀',
      default: 40,
      min: 4,
      max: 180,
      step: 2,
      description: 'Radial frequency band to isolate.',
    },
    {
      kind: 'number',
      key: 'bandwidthW',
      label: 'Bandwidth W',
      default: 16,
      min: 2,
      max: 80,
      step: 2,
      description: 'Width of the passed frequency ring.',
    },
    {
      kind: 'number',
      key: 'orderN',
      label: 'Butterworth order n',
      default: 2,
      min: 1,
      max: 6,
      step: 1,
      description: 'Transition steepness for Butterworth band-pass.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const shape =
      params.shape === 'ideal' || params.shape === 'gaussian' ? params.shape : 'butterworth';
    const kind =
      shape === 'ideal'
        ? 'band-pass-ideal'
        : shape === 'gaussian'
          ? 'band-pass-gaussian'
          : 'band-pass-butterworth';
    const d0 = Number(params.cutoffD0 ?? 40);
    const w = Number(params.bandwidthW ?? 16);
    const n = Number(params.orderN ?? 2);
    let rawOut: Float64Array = new Float64Array(0);
    let paddedDims = { paddedW: 0, paddedH: 0 };

    runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const result = applyFrequencyFilter(plane, width, height, {
        kind,
        cutoffD0: d0,
        bandwidthW: w,
        orderN: n,
        avoidWraparound: true,
      });
      paddedDims = { paddedW: result.paddedW, paddedH: result.paddedH };
      rawOut = result.raw;
      return result.raw;
    });

    return {
      output: scaleRawToUint8(rawOut, 'shift-scale'),
      width,
      height,
      channels: 1,
      raw: rawOut,
      displayScaling: 'shift-scale',
      metadata: {
        'Padded DFT size': `${paddedDims.paddedW} × ${paddedDims.paddedH}`,
        'Passed band': `D₀=${d0}, W=${w}`,
      },
    };
  },
  formula: {
    latex: 'H_{\\text{BP}}(u, v) = 1 - H_{\\text{BR}}(u, v)',
    symbols: [
      { symbol: 'H_{\\text{BR}}', meaning: 'Matching band-reject transfer function' },
      { symbol: 'D_0, W', meaning: 'Center frequency radius and ring bandwidth' },
    ],
  },
  effects: {
    summary: 'Isolates only the periodic patterns and textures residing within radius D₀ ± W/2 (DC removed, shifted to mid-gray 128).',
    noise: 'Extracts narrowband periodic interference so you can inspect the noise pattern itself.',
    detail: 'Discards slow illumination shading and extreme high frequencies outside the passband.',
    edges: 'Highlights oriented stripes and oscillations matching the selected spatial frequency band.',
  },
  whenToUse: 'Diagnostic isolation of periodic noise before subtracting or tuning a band-reject / notch filter.',
  sideEffects: 'Removes DC average intensity so output must be shifted around 128 for viewing.',
  pythonEquivalent: `H_bp = 1.0 - H_br
pattern = np.real(np.fft.ifft2(np.fft.ifftshift(np.fft.fftshift(np.fft.fft2(f)) * H_bp)))`,
  theoryId: 'unit4-restoration',
};
