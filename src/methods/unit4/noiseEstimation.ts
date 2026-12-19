import { estimateNoiseFromFlatStrips } from '../../core/unit4/restoration.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const noiseEstimationMethod: MethodDefinition = {
  id: 'noise-estimation',
  name: 'Noise parameter estimation (flat strips)',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'select',
      key: 'blockSize',
      label: 'Patch size',
      default: '16',
      options: [
        { value: '8', label: '8 × 8' },
        { value: '16', label: '16 × 16' },
        { value: '32', label: '32 × 32' },
      ],
      description: 'Block width used to locate the flattest 25% of image regions for variance estimation.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const blockSize = Number(params.blockSize ?? 16);
    let summary = { patchCount: 0, meanIntensity: 0, estimatedSigma: 0, estimatedVariance: 0 };
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const est = estimateNoiseFromFlatStrips(plane, width, height, blockSize);
      summary = {
        patchCount: est.patchCount,
        meanIntensity: est.meanIntensity,
        estimatedSigma: est.estimatedSigma,
        estimatedVariance: est.estimatedVariance,
      };
      return est.localStdMap;
    });
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'min-max',
      metadata: {
        'Estimated σ (flat strips)': summary.estimatedSigma.toFixed(2),
        'Estimated variance σ²': summary.estimatedVariance.toFixed(2),
        'Flat-patch mean μ': summary.meanIntensity.toFixed(1),
        'Flat patches used': summary.patchCount,
      },
    };
  },
  formula: {
    latex: '\\hat{\\mu} = \\frac{1}{|S|} \\sum_{z_i \\in S} z_i, \\quad \\hat{\\sigma}^2 = \\frac{1}{|S|} \\sum_{z_i \\in S} (z_i - \\hat{\\mu})^2',
    symbols: [
      { symbol: 'S', meaning: 'Pixels inside the lowest-variance (flattest) patches' },
      { symbol: '\\hat{\\mu}', meaning: 'Sample mean of the flat strip' },
      { symbol: '\\hat{\\sigma}^2', meaning: 'Estimated additive noise variance' },
    ],
  },
  effects: {
    summary: 'Visualizes blockwise local standard deviation (4× scaled) and estimates noise μ and σ from flat patches.',
    noise: 'Uniform background noise shows consistent brightness across flat blocks; texture and edges appear bright.',
    detail: 'Replaces image pixels with a diagnostic map of local dispersion per block.',
    edges: 'High-contrast edges inflate variance in the blocks that straddle them.',
  },
  whenToUse: 'Estimating unknown noise variance σ² before configuring Wiener or adaptive noise-reduction filters.',
  sideEffects: 'On heavily textured images with few truly flat regions, estimated σ overestimates sensor noise.',
  pythonEquivalent: `vars = [np.var(patch) for patch in patches]
flat_vars = np.sort(vars)[:max(1, len(vars) // 4)]
sigma_hat = np.sqrt(np.mean(flat_vars))`,
  theoryId: 'unit4-restoration',
};
