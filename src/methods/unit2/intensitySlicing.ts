import { intensitySlicingTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const intensitySlicingMethod: MethodDefinition = {
  id: 'intensity-slicing',
  name: 'Intensity-level slicing',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'low',
      label: 'Range start A',
      min: 0,
      max: 255,
      step: 1,
      default: 100,
      description: 'Lower bound of the highlighted intensity band.',
    },
    {
      kind: 'number',
      key: 'high',
      label: 'Range end B',
      min: 0,
      max: 255,
      step: 1,
      default: 160,
      description: 'Upper bound of the highlighted intensity band.',
    },
    {
      kind: 'boolean',
      key: 'preserveBackground',
      label: 'Preserve background',
      default: true,
      description: 'Keep intensities outside [A, B] unchanged instead of setting them to black.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const low = Number(params.low ?? 100);
    const high = Number(params.high ?? 160);
    const preserve = Boolean(params.preserveBackground ?? true);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      intensitySlicingTransform(plane, low, high, 255, preserve),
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
    latex: 's = \\begin{cases} L - 1 & A \\le r \\le B \\\\ r \\text{ (or } 0\\text{)} & \\text{otherwise} \\end{cases}',
    symbols: [
      { symbol: '[A, B]', meaning: 'Target intensity band to highlight' },
      { symbol: 'r', meaning: 'Input pixel intensity' },
    ],
  },
  effects: {
    summary: 'Highlights pixels in [A, B] at white; isolates specific bands or flattens background.',
    noise: 'Noise near boundaries A or B causes speckled band edges.',
    detail: 'Collapses variations inside [A, B] to a single highlight level.',
    edges: 'Creates sharp artificial contours at intensities A and B.',
  },
  whenToUse: 'Isolating materials or features that share a known brightness band (e.g., water or bone density).',
  sideEffects: 'Gradations inside the selected slice are lost.',
  pythonEquivalent: `out = img.copy() if preserve else np.zeros_like(img)
out[(img >= A) & (img <= B)] = 255`,
  theoryId: 'unit2-point-transforms',
};
