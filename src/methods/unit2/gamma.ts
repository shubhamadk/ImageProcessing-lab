import { gammaTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const gammaMethod: MethodDefinition = {
  id: 'gamma-transform',
  name: 'Power-law (gamma) transform',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'gamma',
      label: 'Gamma',
      min: 0.1,
      max: 5.0,
      step: 0.1,
      default: 0.5,
      description: 'Values < 1 brighten dark regions; values > 1 darken and expand bright regions.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const gamma = Number(params.gamma ?? 0.5);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      gammaTransform(plane, gamma),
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
    latex: 's = (L - 1) \\cdot \\left(\\frac{r}{L - 1}\\right)^{\\gamma}',
    symbols: [
      { symbol: 'r', meaning: 'Input intensity' },
      { symbol: '\\gamma', meaning: 'Exponent controlling curve shape' },
      { symbol: 's', meaning: 'Output intensity' },
    ],
  },
  effects: {
    summary: 'Adjustable tonal curve: gamma < 1 brightens shadows, gamma > 1 deepens highlights.',
    noise: 'Amplifies shadow noise when gamma < 1; amplifies highlight noise when gamma > 1.',
    detail: 'Reveals shadow detail for gamma < 1 or bright detail for gamma > 1.',
    edges: 'Preserves edge positions while shifting contrast across tonal bands.',
  },
  whenToUse: 'Display calibration or tuning brightness when an image is systematically too dark or too washed out.',
  sideEffects: 'Extreme gamma values compress half of the tonal scale into a narrow band.',
  pythonEquivalent: `out = np.clip(255.0 * np.power(img / 255.0, gamma), 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-point-transforms',
};
