import { fromBinary, open, subtract, toBinary } from '../../core/morphology';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'white-tophat',
  name: 'Top-hat (white)',
  summary: 'The image minus its opening: exactly the small bright parts that opening removed.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'T(A) = A - (A \\circ B)',
  symbols: ['A: the object; B: the structuring element', 'A ∘ B: opening of A by B'],
  effects: {
    noise: 'Isolates small bright specks and thin spurs, so noise shows up on its own.',
    detail: 'Returns everything narrower than the element.',
    edges: 'Corners and thin protrusions of objects appear; straight edges do not.',
  },
  whenToUse: 'Use it to find what an opening removes: small specks, thin lines and sharp tips.',
  sideEffects: 'The result is empty if the element is smaller than every feature. Pixels outside the image count as background.',
  python: 'out = A & ~binary_opening(A, B)',
  theoryId: 'unit5/opening-closing',
};

export const run: RunFn = (input, width, height, params) => {
  const A = toBinary(input);
  return { image: fromBinary(subtract(A, open(A, width, height, seOf(params)))), width, height, display: 'clip', kind: 'binary' };
};
