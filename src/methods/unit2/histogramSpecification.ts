import {
  histogramSpecification,
  type TargetHistogramPreset,
} from '../../core/unit2/histogram.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const histogramSpecificationMethod: MethodDefinition = {
  id: 'histogram-specification',
  name: 'Histogram specification (matching)',
  unit: 2,
  family: 'histogram-processing',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'select',
      key: 'preset',
      label: 'Target distribution',
      default: 'bimodal',
      options: [
        { value: 'bimodal', label: 'Bimodal (high-contrast foreground/background)' },
        { value: 'midtone-bell', label: 'Midtone bell (balanced contrast)' },
        { value: 'dark-skewed', label: 'Dark-skewed (preserve dark shadows)' },
        { value: 'bright-skewed', label: 'Bright-skewed (high-key tone)' },
        { value: 'uniform', label: 'Uniform (matches equalization)' },
      ],
      description: 'Desired output probability density shape G(z).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const preset = (params.preset as TargetHistogramPreset | undefined) ?? 'bimodal';
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      histogramSpecification(plane, preset).raw,
    );
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
    };
  },
  formula: {
    latex: 'z_k = G^{-1}(T(r_k)) = \\arg\\min_z \\left| \\sum_{i=0}^{z} p_z(i) - \\sum_{j=0}^{k} p_r(j) \\right|',
    symbols: [
      { symbol: 'T(r_k)', meaning: 'CDF of the input image' },
      { symbol: 'G(z)', meaning: 'CDF of the target histogram' },
      { symbol: 'z_k', meaning: 'Matched output gray level' },
    ],
  },
  effects: {
    summary: 'Reshapes the intensity distribution to match a chosen target PDF instead of a flat one.',
    noise: 'Noise behaviour follows the local slope of the matched mapping.',
    detail: 'Preserves tonal balance better than blind equalization when shadows dominate.',
    edges: 'Contrast across edges increases where the target PDF allocates more levels.',
  },
  whenToUse: 'Images where standard histogram equalization makes dark backgrounds overly bright or washed out.',
  sideEffects: 'Discrete CDF matching can merge adjacent levels when the target PDF has flat gaps.',
  pythonEquivalent: `lut = np.array([np.argmin(np.abs(target_cdf - src_cdf[r])) for r in range(256)], dtype=np.uint8)
out = lut[img]`,
  theoryId: 'unit2-histogram-processing',
};
