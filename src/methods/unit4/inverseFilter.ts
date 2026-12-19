import {
  applyDegradationModel,
  applyRestorationDeconvolution,
} from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const inverseFilterMethod: MethodDefinition = {
  id: 'inverse-filter',
  name: 'Inverse filter (radially limited)',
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
      description: 'Apply the degradation PSF + sensor noise first so you can observe restoration on clean samples; turn off to deconvolve an already-blurred image.',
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
      description: 'Known degradation point spread function to invert.',
    },
    {
      kind: 'number',
      key: 'blurParam',
      label: 'PSF strength (σ or length)',
      default: 2.5,
      min: 0.5,
      max: 12,
      step: 0.5,
      description: 'Width of the blur kernel.',
    },
    {
      kind: 'number',
      key: 'noiseSigma',
      label: 'Demo noise σ',
      default: 2,
      min: 0,
      max: 25,
      step: 1,
      description: 'Increase to watch direct division G/H amplify noise N/H as cutoff grows.',
    },
    {
      kind: 'number',
      key: 'cutoffRadius',
      label: 'Cutoff radius D_cut',
      default: 40,
      min: 8,
      max: 200,
      step: 4,
      description: 'Maximum frequency radius where G / H division is applied; avoids dividing near zero H.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const simulate = params.simulateDegradation !== false;
    const blurKind = params.blurKind === 'motion' ? 'motion' : 'gaussian';
    const blurParam = Number(params.blurParam ?? 2.5);
    const noiseSigma = Number(params.noiseSigma ?? 2);
    const cutoffRadius = Number(params.cutoffRadius ?? 40);

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const degraded = simulate
        ? applyDegradationModel(plane, width, height, blurKind, blurParam, 0, noiseSigma, 42)
        : plane;
      return applyRestorationDeconvolution(degraded, width, height, {
        mode: 'inverse',
        blurKind,
        blurParam,
        angleDeg: 0,
        cutoffRadius,
        wienerK: 0,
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
        Mode: simulate ? 'Simulated blur+noise → Inverse' : 'Direct Inverse on input',
        'Cutoff radius': `${cutoffRadius} px`,
      },
    };
  },
  formula: {
    latex: '\\hat{F}(u, v) = F(u, v) + \\frac{N(u, v)}{H(u, v)} \\quad \\text{for } D(u, v) \\le D_{\\text{cut}}',
    symbols: [
      { symbol: 'H(u,v)', meaning: 'Frequency response of the known blur PSF' },
      { symbol: 'N(u,v)', meaning: 'Noise spectrum (amplified wherever |H| is small)' },
      { symbol: 'D_{\\text{cut}}', meaning: 'Cutoff radius protecting high frequencies from division by tiny H' },
    ],
  },
  effects: {
    summary: 'Sharpens known blur inside D_cut by dividing by H(u, v), but catastrophically amplifies noise wherever H is small.',
    noise: 'Amplifies noise as N(u, v) / H(u, v); raising D_cut or noise σ quickly overwhelms the image.',
    detail: 'Recovers fine spatial detail lost to known blur if noise is very small.',
    edges: 'Restores sharp step edges up to the cutoff frequency, often leaving ringing if D_cut is small.',
  },
  whenToUse: 'Nearly noiseless images with a well-characterized blur PSF, or illustrating why regularized Wiener filtering is needed.',
  sideEffects: 'Severe noise blow-up and ringing without an explicit noise-regularization parameter.',
  pythonEquivalent: `F_hat = np.where((D <= D_cut) & (np.abs(H) > eps), G / H, G)
f_hat = np.real(np.fft.ifft2(F_hat))`,
  theoryId: 'unit4-restoration',
};
