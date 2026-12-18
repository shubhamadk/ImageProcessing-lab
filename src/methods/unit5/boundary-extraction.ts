import { boundary, fromBinary, toBinary } from '../../core/morphology';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'boundary-extraction',
  name: 'Boundary extraction',
  summary: 'The object minus its erosion: a one-pixel outline.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: seParams('square', 3),
  formula: '\\beta(A) = A - (A \\ominus B)',
  symbols: ['A: the object; B: the structuring element', 'β(A): the boundary of A', 'A ⊖ B: erosion of A by B'],
  effects: {
    noise: 'Every speck becomes its own small outline.',
    detail: 'Holes and notches also get outlines, so the result follows every detail.',
    edges: 'The outline is one element-radius thick. A cross element gives the thinner, 8-connected boundary; a 3 × 3 square element removes more pixels from the inside and gives a slightly thicker, 4-connected boundary.',
  },
  whenToUse: 'Use it to get the outline of binary objects, for example before measuring perimeter or computing a chain code.',
  sideEffects: 'Objects touching the image border get no outline along the border, since the outside is background and erosion removes the pixels next to it.',
  python: 'boundary = A & ~binary_erosion(A, B)',
  theoryId: 'unit5/boundary-extraction',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(boundary(toBinary(input), width, height, seOf(params))), width, height, display: 'clip', kind: 'binary',
});
