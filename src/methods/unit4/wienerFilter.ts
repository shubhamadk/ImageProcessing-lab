import {
  applyDegradationModel,
  applyRestorationDeconvolution,
} from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const wienerFilterMethod: MethodDefinition = {
  id: 'wiener-filter',
  name: 'Wiener filter (MMSE)',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'boolean',
      key: 'simulateDegradation',
      label: 'Blur & add noise first (demo)',
      default: true,
      description: 'Apply Gaussian/motion blur and sensor noise first, then restore with Wiener filtering.',
    },
    {
      kind: 'select',
      key: 'blurKind',
      label: 'PSF model H(u, v)',
      default: 'gaussian',
      options: [
        { value: 'gaussian', label: 'Gaussian blur PSF' },
        { value: 'motion', label: 'Linear motion blur PSF' },
      ],
      description: 'Known blur PSF to deconvolve.',
    },
    {
      kind: 'number',
      key: 'blurParam',
      label: 'PSF strength (σ or length)',
      default: 2.5,
      min: 0.5,
      max: 12,
      step: 0.5,
      description: 'Standard deviation or motion length of the blur PSF.',
    },
    {
      kind: 'number',
      key: 'noiseSigma',
      label: 'Demo noise σ',
      default: 6,
      min: 0,
      max: 30,
      step: 1,
      description: 'Additive noise level when demo degradation is enabled.',
    },
    {
      kind: 'number',
      key: 'wienerK',
      label: 'NSR constant K',
      default: 0.02,
      min: 0.0005,
      max: 0.25,
      step: 0.005,
      description: 'Noise-to-signal power ratio K; prevents division by zero and trades sharpness for noise stability.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const simulate = params.simulateDegradation !== false;
    const blurKind = params.blurKind === 'motion' ? 'motion' : 'gaussian';
    const blurParam = Number(params.blurParam ?? 2.5);
    const noiseSigma = Number(params.noiseSigma ?? 6);
    const wienerK = Number(params.wienerK ?? 0.02);

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const degraded = simulate
        ? applyDegradationModel(plane, width, height, blurKind, blurParam, 0, noiseSigma, 42)
        : plane;
      return applyRestorationDeconvolution(degraded, width, height, {
        mode: 'wiener',
        blurKind,
        blurParam,
        angleDeg: 0,
        cutoffRadius: Math.max(width, height),
        wienerK,
      });
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Mode: simulate ? 'Simulated blur+noise → Wiener' : 'Direct Wiener on input',
        'Regularization K': wienerK.toFixed(4),
      },
    };
  },
  formula: {
    latex: '\\hat{F}(u, v) = \\left[ \\frac{H^*(u, v)}{|H(u, v)|^2 + K} \\right] G(u, v)',
    symbols: [
      { symbol: 'H^*(u,v)', meaning: 'Complex conjugate of the degradation PSF' },
      { symbol: 'K', meaning: 'Constant approximating S_\\eta(u,v) / S_f(u,v) (noise-to-signal ratio)' },
      { symbol: '\\hat{F}(u,v)', meaning: 'Minimum mean-square error (MMSE) estimate of original spectrum' },
    ],
  },
  effects: {
    summary: 'Deblurs degraded images while suppressing noise amplification at frequencies where |H(u, v)|² is smaller than K.',
    noise: 'Small K leaves residual noise speckles; larger K smooths noise at the cost of slight residual blur.',
    detail: 'Recovers far cleaner textures in noisy blur than direct inverse filtering.',
    edges: 'Restores edge sharpness cleanly with controlled ringing when K matches noise power.',
  },
  whenToUse: 'Standard linear deconvolution when both blur PSF and approximate noise-to-signal ratio are known.',
  sideEffects: 'Requires tuning or estimating K and the PSF; assumes stationary noise and linear space-invariant blur.',
  pythonEquivalent: `W = np.conj(H) / (np.abs(H)**2 + K)
f_hat = np.real(np.fft.ifft2(W * G))`,
  theoryId: 'unit4-restoration',
};
