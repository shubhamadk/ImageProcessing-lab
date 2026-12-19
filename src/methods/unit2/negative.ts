import { negativeTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const negativeMethod: MethodDefinition = {
  id: 'negative',
  name: 'Digital negative',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [],
  process: (input, width, height, channels, _params, context) => {
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, negativeTransform);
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
    latex: 's = L - 1 - r',
    symbols: [
      { symbol: 'r', meaning: 'Input pixel intensity in [0, L - 1]' },
      { symbol: 's', meaning: 'Output pixel intensity' },
      { symbol: 'L', meaning: 'Number of gray levels (256 for 8-bit images)' },
    ],
  },
  effects: {
    summary: 'Inverts brightness; preserves edge magnitude and fine detail, flips noise polarity.',
    noise: 'Unchanged amplitude; dark noise becomes bright and bright noise becomes dark.',
    detail: 'Preserved exactly (one-to-one lossless mapping on integers).',
    edges: 'Locations preserved; step direction reverses.',
  },
  whenToUse: 'Highlighting light structures embedded in large dark regions, such as medical radiographs.',
  sideEffects: 'Completely inverts tonal interpretation of the scene.',
  pythonEquivalent: `def negative(img):
    return (255 - img).astype(np.uint8)`,
  theoryId: 'unit2-point-transforms',
};
