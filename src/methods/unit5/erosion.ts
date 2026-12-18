import { erode, fromBinary, toBinary } from '../../core/morphology';
import { morphTrace } from '../../core/morphtrace';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'erosion',
  name: 'Erosion',
  summary: 'Shrinks objects: a pixel stays only if the element fits entirely inside the object.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'A \\ominus B = \\{\\, z \\mid B_z \\subseteq A \\,\\}',
  symbols: ['A: the object (the white pixels)', 'B: the structuring element, with its origin at the centre', 'B_z: B moved so its origin is at z', '⊖: erosion'],
  effects: {
    noise: 'Removes isolated noise specks smaller than the element.',
    detail: 'Thin parts and small details disappear.',
    edges: 'Objects get smaller; their edges move inwards by the element’s radius.',
  },
  whenToUse: 'Use it to remove small specks, to separate objects that touch, and as a building block for opening and boundary extraction.',
  sideEffects: 'Objects get smaller, and thin objects vanish.. Pixels outside the image count as background.',
  python: 'from scipy.ndimage import binary_erosion\nout = binary_erosion(A, structure=B, border_value=0)',
  theoryId: 'unit5/erosion-dilation',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(erode(toBinary(input), width, height, seOf(params))),
  width, height, display: 'clip', kind: 'binary',
});

export const trace: TraceFn = (input, w, h, x, y, params) => morphTrace('erosion', input, w, h, x, y, seOf(params));
