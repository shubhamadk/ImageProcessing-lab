import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  buildStructuringElement,
  morphologicalSkeleton,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape } from './helpers.ts';

export const skeletonMethod: MethodDefinition = {
  id: 'morph-skeleton',
  name: 'Skeletonization',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'select',
      key: 'seShape',
      label: 'Structuring element (SE)',
      default: 'cross',
      options: [
        { value: 'cross', label: 'Cross (4-connected)' },
        { value: 'square', label: 'Square (8-connected)' },
        { value: 'diamond', label: 'Diamond' },
      ],
      description: '3×3 probe used iteratively in Lantuéjoul’s morphological skeleton formula.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const shape = resolveSeShape(params.seShape);
    const se = buildStructuringElement(shape, 3);
    let maxK = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const out = morphologicalSkeleton(binary, width, height, se, 30);
      maxK = out.maxK;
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
        'Max erosion order K': maxK,
      },
    };
  },
  formula: {
    latex: 'S(A) = \\bigcup_{k=0}^{K} S_k(A), \\quad S_k(A) = (A \\ominus kB) - \\bigl[(A \\ominus kB) \\circ B\\bigr]',
    symbols: [
      { symbol: 'A \\ominus kB', meaning: 'k successive erosions of foreground set A by B' },
      { symbol: 'S_k(A)', meaning: 'Skeleton subset at maximal inscribed radius k' },
    ],
  },
  effects: {
    summary: 'Extracts the medial axis representation of binary shapes via iterative erosion minus opening.',
    noise: 'Sensitive to small boundary bumps; smooth binary masks with opening first.',
    detail: 'Compacts thick silhouettes down to sparse medial points sufficient for reconstruction.',
    edges: 'Produces thin skeletal ridge points equidistant from opposite edges.',
  },
  whenToUse: 'Representing thick shapes compactly by their medial axis subsets.',
  sideEffects: 'Discrete morphological skeletons are not always 100% connected like Golay thinning.',
  pythonEquivalent: `# Union of (eroded - open(eroded)) over k=0..K until eroded is empty`,
  theoryId: 'unit5-advanced-morphology',
};
