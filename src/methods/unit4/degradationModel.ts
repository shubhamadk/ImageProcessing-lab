import { applyDegradationModel } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const degradationModelMethod: MethodDefinition = {
  id: 'degradation-model',
  name: 'Degradation model (blur + noise)',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'select',
      key: 'blurKind',
      label: 'Blur PSF model',
      default: 'gaussian',
      options: [
        { value: 'gaussian', label: 'Gaussian blur PSF' },
        { value: 'motion', label: 'Linear motion blur PSF' },
      ],
      description: 'Point spread function h(x, y) convolved with the input image.',
    },
    {
      kind: 'number',
      key: 'blurParam',
      label: 'Blur strength (σ or length)',
      default: 2.5,
      min: 0.5,
      max: 15,
      step: 0.5,
      description: 'Standard deviation for Gaussian blur or stroke length in pixels for motion blur.',
    },
    {
      kind: 'number',
      key: 'angleDeg',
      label: 'Motion angle (°)',
      default: 0,
      min: 0,
      max: 180,
      step: 15,
      description: 'Direction of linear camera motion when motion blur is chosen.',
    },
    {
      kind: 'number',
      key: 'noiseSigma',
      label: 'Additive noise σ',
      default: 6,
      min: 0,
      max: 40,
      step: 2,
      description: 'Standard deviation of zero-mean Gaussian noise added after blurring.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const blurKind = params.blurKind === 'motion' ? 'motion' : 'gaussian';
    const blurParam = Number(params.blurParam ?? 2.5);
    const angleDeg = Number(params.angleDeg ?? 0);
    const noiseSigma = Number(params.noiseSigma ?? 6);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyDegradationModel(plane, width, height, blurKind, blurParam, angleDeg, noiseSigma, 42),
    );
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Blur model': blurKind === 'motion' ? `Motion (${blurParam}px @ ${angleDeg}°)` : `Gaussian (σ=${blurParam})`,
        'Noise σ': noiseSigma.toFixed(1),
      },
    };
  },
  formula: {
    latex: 'g(x, y) = h(x, y) * f(x, y) + \\eta(x, y) \\iff G(u, v) = H(u, v)F(u, v) + N(u, v)',
    symbols: [
      { symbol: 'f', meaning: 'Original undegraded image' },
      { symbol: 'h, H', meaning: 'Linear degradation function (PSF) and its DFT' },
      { symbol: '\\eta, N', meaning: 'Additive noise term and its DFT' },
    ],
  },
  effects: {
    summary: 'Simulates linear spatial blur followed by additive sensor noise.',
    noise: 'Adds independent zero-mean Gaussian noise everywhere.',
    detail: 'Attenuates high-frequency spatial detail according to H(u, v).',
    edges: 'Spreads sharp steps across a ramp of width determined by the PSF.',
  },
  whenToUse: 'Generating controlled degraded inputs to test Inverse and Wiener restoration filters.',
  sideEffects: 'Circular DFT convolution assumes periodic extension around image boundaries.',
  pythonEquivalent: `G = np.fft.fft2(f) * H
blurred = np.real(np.fft.ifft2(G))
g = np.clip(blurred + rng.normal(0, sigma, f.shape), 0, 255)`,
  theoryId: 'unit4-restoration',
};
