import { close, fromBinary, subtract, toBinary } from '../../core/morphology';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'black-tophat',
  name: 'Top-hat (black)',
  summary: 'The closing minus the image: exactly the small gaps and holes that closing filled.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'T_b(A) = (A \\bullet B) - A',
  symbols: ['A: the object; B: the structuring element', 'A • B: closing of A by B'],
  effects: {
    noise: 'Isolates small dark specks and holes inside objects.',
    detail: 'Returns every gap and hole narrower than the element.',
    edges: 'Notches and small bays in outlines appear.',
  },
  whenToUse: 'Use it to find what a closing fills: small holes, gaps and notches.',
  sideEffects: 'Pixels outside the image count as background, so near the border the closing can remove pixels and the result may show them.',
  python: 'out = binary_closing(A, B) & ~A',
  theoryId: 'unit5/opening-closing',
};

export const run: RunFn = (input, width, height, params) => {
  const A = toBinary(input);
  return { image: fromBinary(subtract(close(A, width, height, seOf(params)), A)), width, height, display: 'clip', kind: 'binary' };
};
