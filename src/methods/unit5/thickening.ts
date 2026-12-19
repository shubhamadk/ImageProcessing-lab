import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { binary01ToFloat255, morphologicalThickening } from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const thickeningMethod: MethodDefinition = {
  id: 'morph-thickening',
  name: 'Thickening',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'number',
      key: 'maxIterations',
      label: 'Iterations',
      default: 4,
      min: 1,
      max: 20,
      step: 1,
      description: 'Number of dual-thinning passes expanding foreground regions without merging separate components.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const maxIt = Number(params.maxIterations ?? 4);
    let iters = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const out = morphologicalThickening(binary, width, height, maxIt);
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
    latex: 'A \\odot B = A \\cup (A \\circledast B) = \\bigl(A^c \\otimes B\\bigr)^c',
    symbols: [
      { symbol: 'A^c \\otimes B', meaning: 'Dual thinning applied to the binary background complement' },
    ],
  },
  effects: {
    summary: 'Grows foreground regions symmetrically by thinning the background, keeping separate objects disconnected.',
    noise: 'Expands tiny foreground specks into larger patches without touching neighbors.',
    detail: 'Thickens strokes while preserving background separating channels.',
    edges: 'Expands boundaries outward evenly.',
  },
  whenToUse: 'Computing morphological Voronoi/SKIZ regions or thickening thin marks without merging adjacent shapes.',
  sideEffects: 'Can produce spiky corners if run for many iterations.',
  pythonEquivalent: `thk = 255 - thin(255 - binary, iterations=k)`,
  theoryId: 'unit5-advanced-morphology',
};
