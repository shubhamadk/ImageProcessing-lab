import { inverseLogTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const inverseLogMethod: MethodDefinition = {
  id: 'inverse-log-transform',
  name: 'Inverse log transformation',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'base',
      label: 'Exponential base',
      min: 2,
      max: 25,
      step: 1,
      default: 10,
      description: 'Controls how aggressively dark intensities are compressed and highlights expanded.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const base = Number(params.base ?? 10);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      inverseLogTransform(plane, base),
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
    latex: 's = (L - 1) \\cdot \\frac{b^{r / (L - 1)} - 1}{b - 1}',
    symbols: [
      { symbol: 'r', meaning: 'Input intensity in [0, L - 1]' },
      { symbol: 'b', meaning: 'Exponential base (> 1)' },
      { symbol: 's', meaning: 'Output intensity' },
    ],
  },
  effects: {
    summary: 'Compresses dark tones and expands bright intensities; reverses log compression.',
    noise: 'Suppresses dark-region noise; exaggerates variation near white.',
    detail: 'Separates bright textures while merging shadow gradations.',
    edges: 'Sharpens bright-region edges; reduces contrast on dark edges.',
  },
  whenToUse: 'Overexposed or bright-washed scenes where contrast lives near the top of the scale.',
  sideEffects: 'Dark regions lose visibility and may crush toward black.',
  pythonEquivalent: `out = 255.0 * (np.power(base, img / 255.0) - 1.0) / (base - 1.0)`,
  theoryId: 'unit2-point-transforms',
};
