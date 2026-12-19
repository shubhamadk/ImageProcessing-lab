import { applyFrequencyFilter } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const bandRejectFilterMethod: MethodDefinition = {
  id: 'band-reject-filter',
  name: 'Band-reject filter',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: true,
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
      description: 'Shape of the radial attenuation band around radius D_0.',
    },
    {
      kind: 'number',
      key: 'cutoffD0',
      label: 'Center radius D₀',
      default: 40,
      min: 4,
      max: 180,
      step: 2,
      description: 'Radial frequency of the periodic interference ring (scaled to image width).',
    },
    {
      kind: 'number',
      key: 'bandwidthW',
      label: 'Bandwidth W',
      default: 16,
      min: 2,
      max: 80,
      step: 2,
      description: 'Width of the rejected radial frequency band.',
    },
    {
      kind: 'number',
      key: 'orderN',
      label: 'Butterworth order n',
      default: 2,
      min: 1,
      max: 6,
      step: 1,
      description: 'Transition steepness when Butterworth shape is selected.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const shape =
      params.shape === 'ideal' || params.shape === 'gaussian' ? params.shape : 'butterworth';
    const kind =
      shape === 'ideal'
        ? 'band-reject-ideal'
        : shape === 'gaussian'
          ? 'band-reject-gaussian'
          : 'band-reject-butterworth';
    const d0 = Number(params.cutoffD0 ?? 40);
    const w = Number(params.bandwidthW ?? 16);
    const n = Number(params.orderN ?? 2);
    let paddedDims = { paddedW: 0, paddedH: 0 };

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const result = applyFrequencyFilter(plane, width, height, {
        kind,
        cutoffD0: d0,
        bandwidthW: w,
        orderN: n,
        avoidWraparound: true,
      });
      paddedDims = { paddedW: result.paddedW, paddedH: result.paddedH };
      return result.raw;
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Padded DFT size': `${paddedDims.paddedW} × ${paddedDims.paddedH}`,
        'Rejected band': `D₀=${d0}, W=${w}`,
      },
    };
  },
  formula: {
    latex: 'H_{\\text{BR}}(u, v) = \\frac{1}{1 + \\left[ \\frac{D(u,v) W}{D(u,v)^2 - D_0^2} \\right]^{2n}}',
    symbols: [
      { symbol: 'D_0', meaning: 'Center radius of the rejected frequency band' },
      { symbol: 'W', meaning: 'Bandwidth of the rejected ring' },
      { symbol: 'n', meaning: 'Butterworth order controlling roll-off sharpness' },
    ],
  },
  effects: {
    summary: 'Attenuates sinusoidal or periodic interference located at radial distance D₀ from DC.',
    noise: 'Removes narrowband periodic stripes (try the periodic noise sample and inspect its FFT magnitude first).',
    detail: 'Preserves spatial textures outside the rejected frequency annulus.',
    edges: 'Well preserved unless W is so wide that Ideal ringing appears.',
  },
  whenToUse: 'Removing periodic interference rings or sinusoidal striping when spatial filters would smear the whole image.',
  sideEffects: 'Ideal band-reject rings introduce concentric ringing ripples; also removes genuine image textures at radius D₀.',
  pythonEquivalent: `D = np.hypot(u - cu, v - cv)
H = 1.0 / (1.0 + ((D * W) / np.where(D*D != D0*D0, D*D - D0*D0, 1e-6)) ** (2 * n))
out = np.real(np.fft.ifft2(np.fft.ifftshift(np.fft.fftshift(np.fft.fft2(f)) * H)))`,
  theoryId: 'unit4-restoration',
};
