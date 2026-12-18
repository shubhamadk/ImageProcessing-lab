import { fromBinary, prune, toBinary } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'pruning',
  name: 'Pruning',
  summary: 'Removes short spurs from a thinned or skeletonised shape, keeping its main branches.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [{ key: 'n', label: 'Spur length (n)', explain: 'Branches shorter than about n pixels are removed. A larger n removes longer spurs.', kind: 'int', min: 1, max: 15, step: 1, default: 3 }],
  formula: 'X_1 = A \\otimes \\{B\\}^n, \\quad X_2 = \\bigcup_{k=1}^{8} (X_1 \\circledast B^k), \\quad X_3 = (X_2 \\oplus H) \\cap A \\;(\\text{n times}), \\quad X_4 = X_1 \\cup X_3',
  symbols: ['{B}: the eight end-point templates; X₁: A thinned n times with them (removes n pixels from every end)', 'X₂: the end points of X₁; H: 3 × 3 block of ones', 'X₃: the end points grown back along A, n times; X₄: the pruned result'],
  effects: {
    noise: 'Removes short spurs that come from noisy outlines.',
    detail: 'Short real branches are removed too.',
    edges: 'Not applicable; the input should already be a thin line drawing.',
  },
  whenToUse: 'Use it after thinning or skeletonising, to remove small spurs caused by irregularities in the outline.',
  sideEffects: 'A spur close to a line end (within n pixels) can be regrown, because it is reachable from the restored end point. Run thinning first; pruning is meant for line drawings.',
  python: '# pruning as in the textbook: thin with the end-point templates n times, restore the end points, add them back\n# (see the steps in the theory page)',
  theoryId: 'unit5/pruning',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(prune(toBinary(input), width, height, Number(params.n))), width, height, display: 'clip', kind: 'binary',
});
