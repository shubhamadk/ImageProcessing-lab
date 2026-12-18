import { open, fromBinary, toBinary } from '../../core/morphology';

import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'opening',
  name: 'Opening',
  summary: 'Erosion followed by dilation: removes small objects and thin spurs, keeps the rest at full size.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'A \\circ B = (A \\ominus B) \\oplus B',
  symbols: ['A: the object; B: the structuring element', 'Equivalent to the union of all copies of B that fit inside A'],
  effects: {
    noise: 'Removes white specks smaller than the element.',
    detail: 'Thin protrusions and narrow bridges are cut.',
    edges: 'Smooths the outline from the inside: sharp corners and spurs are rounded off.',
  },
  whenToUse: 'Use it to remove small bright noise and thin connections without shrinking the large objects much.',
  sideEffects: 'Objects with thin necks may be split. Applying opening twice changes nothing more (it is idempotent).. Pixels outside the image count as background.',
  python: 'from scipy.ndimage import binary_opening\nout = binary_opening(A, structure=B, border_value=0)',
  theoryId: 'unit5/opening-closing',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(open(toBinary(input), width, height, seOf(params))),
  width, height, display: 'clip', kind: 'binary',
});
