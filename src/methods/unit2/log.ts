import { logTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const logMethod: MethodDefinition = {
  id: 'log-transform',
  name: 'Log transformation',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'gain',
      label: 'Scaling multiplier',
      min: 0.4,
      max: 2.0,
      step: 0.1,
      default: 1.0,
      description: 'Multiplies the normalized log constant c = 255 / log(1 + max(r)).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const gain = Number(params.gain ?? 1.0);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      logTransform(plane, gain),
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
    latex: 's = c \\cdot \\ln(1 + r), \\quad c = \\frac{L - 1}{\\ln(1 + r_{\\max})} \\cdot g',
    symbols: [
      { symbol: 'r', meaning: 'Input intensity (>= 0)' },
      { symbol: 's', meaning: 'Output intensity' },
      { symbol: 'c', meaning: 'Normalization constant' },
      { symbol: 'g', meaning: 'User scaling multiplier' },
    ],
  },
  effects: {
    summary: 'Expands dark intensities, compresses bright values; boosts noise in dark areas.',
    noise: 'Amplifies dark-region noise and quantization steps.',
    detail: 'Reveals hidden detail in shadows; compresses subtle bright variations.',
    edges: 'Strengthens shadow edges; softens highlight contrast.',
  },
  whenToUse: 'Dark images and visualizing high-dynamic-range signals such as 2-D Fourier magnitude spectra.',
  sideEffects: 'Can make already bright images look flat and washed out.',
  pythonEquivalent: `c = 255.0 / np.log(1.0 + np.max(img))
out = np.clip(c * np.log(1.0 + img.astype(np.float64)), 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-point-transforms',
};
