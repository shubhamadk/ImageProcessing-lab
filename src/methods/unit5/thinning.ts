import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { binary01ToFloat255, morphologicalThinning } from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const thinningMethod: MethodDefinition = {
  id: 'morph-thinning',
  name: 'Thinning',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'number',
      key: 'maxIterations',
      label: 'Iterations',
      default: 15,
      min: 1,
      max: 40,
      step: 1,
      description: 'Number of full 8-mask Golay L-structuring passes.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const maxIt = Number(params.maxIterations ?? 15);
    let iters = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const out = morphologicalThinning(binary, width, height, maxIt);
      iters = out.iterations;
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
        'Iterations run': iters,
      },
    };
  },
  formula: {
    latex: 'A \\otimes B = A - (A \\circledast B) = A \\cap (A \\circledast B)^c',
    symbols: [
      { symbol: 'B^1 \\dots B^8', meaning: 'Sequence of 8 rotated 3×3 Golay L-element masks' },
    ],
  },
  effects: {
    summary: 'Peels outer boundary layers while keeping connected binary strokes intact down to 1-pixel centerlines.',
    noise: 'Tiny perimeter bumps can leave short side spurs (clean up with Pruning).',
    detail: 'Preserves topology (loops and connectivity) while stripping stroke thickness.',
    edges: 'Reduces thick regions to thin medial arcs.',
  },
  whenToUse: 'Preprocessing printed characters, fingerprints, or line drawings before vectorization.',
  sideEffects: 'Boundary raggedness spawns parasitic endpoint hairs.',
  pythonEquivalent: `# Sequential subtraction of 8 rotated hit-or-miss L-masks until convergence`,
  theoryId: 'unit5-advanced-morphology',
};
