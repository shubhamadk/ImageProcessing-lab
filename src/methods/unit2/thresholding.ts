import { runSingleChannelOp, thresholdTransform } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const thresholdingMethod: MethodDefinition = {
  id: 'thresholding',
  name: 'Binary thresholding',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'threshold',
      label: 'Threshold T',
      min: 0,
      max: 255,
      step: 1,
      default: 128,
      description: 'Pixels >= T map to 255 (white); pixels < T map to 0 (black).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const t = Number(params.threshold ?? 128);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      thresholdTransform(plane, t),
    );
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
    };
  },
  formula: {
    latex: 's = \\begin{cases} 0 & r < T \\\\ L - 1 & r \\ge T \\end{cases}',
    symbols: [
      { symbol: 'T', meaning: 'Threshold intensity in [0, 255]' },
      { symbol: 'r', meaning: 'Input intensity' },
      { symbol: 's', meaning: 'Binary output (0 or 255)' },
    ],
  },
  effects: {
    summary: 'Converts grayscale to two levels; discards texture and creates sharp binary edges.',
    noise: 'Noise near T flips pixels between 0 and 255; noise far from T is suppressed.',
    detail: 'Removes all smooth shading and subtle intensity differences.',
    edges: 'Produces crisp 0/255 boundaries wherever intensities cross T.',
  },
  whenToUse: 'Separating dark foreground objects from a uniform light background (or as an explicit binarization step before morphology).',
  sideEffects: 'Fails when illumination varies unevenly across the image.',
  pythonEquivalent: `binary = np.where(img < T, 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-point-transforms',
};
