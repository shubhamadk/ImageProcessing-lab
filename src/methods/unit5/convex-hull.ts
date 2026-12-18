import { convexHull, fromBinary, toBinary } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'convex-hull',
  name: 'Convex hull',
  summary: 'Fills out concavities with four hit-or-miss templates, limited to the object’s bounding box.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [],
  formula: 'X_k^i = (X_{k-1}^i \\circledast B^i) \\cup A, \\quad D^i = X_{\\text{conv}}^i, \\qquad C(A) = \\bigcup_{i=1}^{4} D^i',
  symbols: ['A: the object', 'B¹ … B⁴: four templates, each looking for background beside an object edge on one side', 'X⁰ = A; each X^i is repeated until it no longer changes', 'C(A): the convex hull, the union of the four results'],
  effects: {
    noise: 'Specks far from the object stretch the hull, because it contains every object pixel.',
    detail: 'All concavities are filled.',
    edges: 'Outlines become straight along the horizontal and vertical directions; the hull is only approximately convex for diagonal shapes.',
  },
  whenToUse: 'Use it to describe the overall extent of a shape, or to measure how concave it is (hull area minus object area).',
  sideEffects: 'This is the textbook morphological hull, not the exact geometric one, and its growth is limited to the bounding box of the object. Remove noise first, since a far-away speck would be included.',
  python: 'from skimage.morphology import convex_hull_image   # exact geometric hull, for comparison\nhull = convex_hull_image(A)',
  theoryId: 'unit5/convex-hull',
};

export const run: RunFn = (input, width, height) => {
  const A = toBinary(input);
  const hull = convexHull(A, width, height);
  return { image: fromBinary(hull), width, height, display: 'clip', kind: 'binary', extras: { note: `Hull area ${hull.reduce((a, v) => a + v, 0)} pixels, object area ${A.reduce((a, v) => a + v, 0)} pixels.` } };
};
