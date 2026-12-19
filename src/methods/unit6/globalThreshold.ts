import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { computeIterativeGlobalThreshold } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const globalThresholdMethod: MethodDefinition = {
  id: 'seg-global-threshold',
  name: 'Iterative global thresholding',
  unit: 6,
  family: 'thresholding-region',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'deltaT',
      label: 'Convergence ΔT',
      default: 0.5,
      min: 0.1,
      max: 5,
      step: 0.1,
      description: 'Stops iterating when successive threshold estimates differ by less than ΔT.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const deltaT = Number(params.deltaT ?? 0.5);
    let threshold = 0;
    let iterations = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const out = computeIterativeGlobalThreshold(plane, deltaT);
      threshold = out.threshold;
      iterations = out.iterations;
      return out.binary;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Converged threshold T': threshold,
        Iterations: iterations,
      },
    };
  },
  formula: {
    latex: 'T_{k+1} = \\frac{1}{2}\\bigl(\\mu_1(T_k) + \\mu_2(T_k)\\bigr)',
    symbols: [
      { symbol: '\\mu_1, \\mu_2', meaning: 'Mean intensity of pixels above and at/below current threshold T_k' },
    ],
  },
  effects: {
    summary: 'Automatically finds a balanced global threshold splitting bimodal histograms into foreground and background.',
    noise: 'Moderate Gaussian noise broadens peaks slightly without destabilizing the midpoint.',
    detail: 'Outputs a crisp binary mask; discards intermediate tonal variation.',
    edges: 'Clean separation under uniform lighting; fails under strong illumination gradients.',
  },
  whenToUse: 'Quick automatic binarization when lighting is even and foreground/background intensities are well separated.',
  sideEffects: 'Fails on shadows or uneven lighting (use Adaptive thresholding instead).',
  pythonEquivalent: `# Start T = img.mean(); loop T_new = 0.5 * (img[img>T].mean() + img[img<=T].mean())`,
  theoryId: 'unit6-thresholding-region',
};
