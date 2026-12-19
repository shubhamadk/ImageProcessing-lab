import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySplitAndMerge } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const splitAndMergeMethod: MethodDefinition = {
  id: 'seg-split-merge',
  name: 'Split and merge (quadtree)',
  unit: 6,
  family: 'thresholding-region',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'stdThreshold',
      label: 'Homogeneity σ threshold',
      default: 18,
      min: 4,
      max: 60,
      step: 2,
      description: 'Blocks with standard deviation above σ split into 4 quadrants.',
    },
    {
      kind: 'select',
      key: 'minBlockSize',
      label: 'Minimum block size',
      default: '8',
      options: [
        { value: '4', label: '4 × 4 px' },
        { value: '8', label: '8 × 8 px' },
        { value: '16', label: '16 × 16 px' },
      ],
      description: 'Prevents subdividing below this spatial resolution.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const stdThreshold = Number(params.stdThreshold ?? 18);
    const minBlock = Number(params.minBlockSize ?? 8);
    let leaves = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const out = applySplitAndMerge(plane, width, height, stdThreshold, minBlock);
      leaves = out.leafCount;
      return out.output;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Quadtree leaf regions': leaves.toLocaleString(),
        'Homogeneity σ': stdThreshold,
      },
    };
  },
  formula: {
    latex: 'P(R_i) = \\text{TRUE} \\iff \\sigma(R_i) \\le \\sigma_{\\text{max}}',
    symbols: [
      { symbol: 'R_i', meaning: 'Quadtree sub-region evaluated top-down for uniformity' },
      { symbol: '\\sigma(R_i)', meaning: 'Standard deviation of pixel intensities inside R_i' },
    ],
  },
  effects: {
    summary: 'Recursively partitions heterogeneous regions into quadrants and paints each uniform leaf with its mean.',
    noise: 'Raises block variance, forcing finer subdivision across noisy flat regions.',
    detail: 'Compresses flat backgrounds into huge blocks while preserving fine tiles along edges.',
    edges: 'Produces characteristic blocky quadtree boundaries near curved contours.',
  },
  whenToUse: 'Top-down adaptive scene partitioning without requiring manual seed points.',
  sideEffects: 'Leaves visible rectangular staircase boundaries along diagonal objects.',
  pythonEquivalent: `# Recursively subdivide quadrant into 4 children if np.std(block) > std_thresh`,
  theoryId: 'unit6-thresholding-region',
};
