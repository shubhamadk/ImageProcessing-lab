import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  morphologicalPruning,
  morphologicalThinning,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const pruningMethod: MethodDefinition = {
  id: 'morph-pruning',
  name: 'Pruning',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'boolean',
      key: 'thinFirst',
      label: 'Thin shape first (recommended)',
      default: true,
      description: 'Run Golay thinning first so pruning removes short parasitic spurs on the resulting skeleton.',
    },
    {
      kind: 'number',
      key: 'passes',
      label: 'Pruning passes',
      default: 4,
      min: 1,
      max: 12,
      step: 1,
      description: 'Number of endpoint pixels trimmed from open branches.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const thinFirst = params.thinFirst !== false;
    const passes = Number(params.passes ?? 4);
    let removed = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const base = thinFirst ? morphologicalThinning(binary, width, height, 15).output : binary;
      const out = morphologicalPruning(base, width, height, passes);
      removed = out.removedPixels;
      return binary01ToFloat255(out.output);
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Binarization: binLabel,
        'Spur pixels removed': removed,
      },
    };
  },
  formula: {
    latex: 'X_1 = A \\otimes \\{ B^1 \\dots B^8 \\}',
    symbols: [
      { symbol: 'B^1 \\dots B^8', meaning: 'Eight rotated 3×3 endpoint hit-or-miss templates' },
    ],
  },
  effects: {
    summary: 'Iteratively removes short dangling endpoint spurs left behind by thinning or skeletonization.',
    noise: 'Cleans parasitic hairs created by noisy binary outlines.',
    detail: 'Preserves closed loops while shortening open branch tips.',
    edges: 'Trims open endpoints by one pixel per pass.',
  },
  whenToUse: 'Cleaning thinned skeletons or OCR character strokes before extracting graph junctions.',
  sideEffects: 'Excessive passes shorten legitimate open lines (e.g. stems of letters like T or Y).',
  pythonEquivalent: `# Repeatedly subtract pixels matching any of 8 rotated 3x3 endpoint masks`,
  theoryId: 'unit5-advanced-morphology',
};
