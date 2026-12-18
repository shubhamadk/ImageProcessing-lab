import { fromBinary, holes, toBinary, union } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'region-filling',
  name: 'Region filling (holes)',
  summary: 'Fills every hole: background regions that are not connected to the image border.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [],
  formula: 'X_k = (X_{k-1} \\oplus B) \\cap A^c, \\quad k = 1, 2, \\dots \\qquad \\text{result} = A \\cup X_{\\text{final}}',
  symbols: ['A: the object; Aᶜ: its complement (the background)', 'X₀: a starting point inside a hole; B: the 4-neighbour cross', 'The iteration stops when X_k = X_{k−1}'],
  effects: {
    noise: 'Small black holes inside objects (pepper noise) are filled; black specks in the background are not.',
    detail: 'Interior detail made of holes disappears.',
    edges: 'Outer boundaries are not changed.',
  },
  whenToUse: 'Use it after thresholding to turn outlines or objects with holes into solid shapes.',
  sideEffects: 'A hole that touches the image border, or a bay that is open to the outside, counts as background and is not filled. All holes are filled at once, instead of starting from one seed point as in the textbook.',
  python: 'from scipy.ndimage import binary_fill_holes\nfilled = binary_fill_holes(A)',
  theoryId: 'unit5/region-filling',
};

export const run: RunFn = (input, width, height) => {
  const A = toBinary(input);
  const { mask, count } = holes(A, width, height);
  return { image: fromBinary(union(A, mask)), width, height, display: 'clip', kind: 'binary', extras: { note: `${count} hole${count === 1 ? '' : 's'} filled (background regions not connected to the border, 4-connected).` } };
};
