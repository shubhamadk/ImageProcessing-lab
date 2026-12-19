import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { binary01ToFloat255, morphologicalConvexHull } from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const convexHullMethod: MethodDefinition = {
  id: 'morph-convex-hull',
  name: 'Convex hull',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'number',
      key: 'maxIterations',
      label: 'Max thickening iterations',
      default: 20,
      min: 2,
      max: 60,
      step: 2,
      description: 'Caps iterations of the 4 directional hit-or-miss templates for interactive speed.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const maxIt = Number(params.maxIterations ?? 20);
    let iters = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const hull = morphologicalConvexHull(binary, width, height, maxIt);
      iters = hull.iterations;
      return binary01ToFloat255(hull.output);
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
    latex: 'X_k^i = (X_{k-1}^i \\circledast B^i) \\cup A, \\quad C(A) = \\bigcup_{i=1}^{4} D^i',
    symbols: [
      { symbol: 'B^i', meaning: 'Four directional 3×3 hit-or-miss templates' },
      { symbol: 'C(A)', meaning: 'Union of converged directional hulls' },
    ],
  },
  effects: {
    summary: 'Wraps concave binary shapes inside a tight convex octagonal/polygonal envelope.',
    noise: 'Fills inward concavities aggressively between nearby white specks.',
    detail: 'Bridges indentations and smooths bays into straight hull facets.',
    edges: 'Replaces concave borders with convex bounding segments.',
  },
  whenToUse: 'Measuring solidity (area / convex hull area) or bridging concave gaps in silhouettes.',
  sideEffects: 'Morphological hulls grow slightly beyond the exact Euclidean convex hull along 45° diagonals.',
  pythonEquivalent: `# Iterative union of 4 directional hit-or-miss thickenings`,
  theoryId: 'unit5-advanced-morphology',
};
