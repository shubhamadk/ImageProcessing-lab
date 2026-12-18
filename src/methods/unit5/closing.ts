import { close, fromBinary, toBinary } from '../../core/morphology';

import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'closing',
  name: 'Closing',
  summary: 'Dilation followed by erosion: fills small holes and gaps, keeps the outer size.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'A \\bullet B = (A \\oplus B) \\ominus B',
  symbols: ['A: the object; B: the structuring element', 'Equivalent to the complement of the union of all copies of B that fit in the background'],
  effects: {
    noise: 'Fills small black specks inside objects.',
    detail: 'Narrow gaps and small holes are filled.',
    edges: 'Smooths the outline from the outside: small bays and notches are filled.',
  },
  whenToUse: 'Use it to close small gaps and fill small holes in objects without growing them much.',
  sideEffects: 'Close objects can be joined. Near the image border, pixels outside count as background, so shapes touching the border can lose pixels.. Pixels outside the image count as background.',
  python: 'from scipy.ndimage import binary_closing\nout = binary_closing(A, structure=B, border_value=0)',
  theoryId: 'unit5/opening-closing',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(close(toBinary(input), width, height, seOf(params))),
  width, height, display: 'clip', kind: 'binary',
});
