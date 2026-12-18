import { dilate, fromBinary, toBinary } from '../../core/morphology';
import { morphTrace } from '../../core/morphtrace';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'dilation',
  name: 'Dilation',
  summary: 'Grows objects: a pixel is set if the element touches the object when placed there.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'A \\oplus B = \\{\\, z \\mid (\\hat B)_z \\cap A \\neq \\varnothing \\,\\}',
  symbols: ['A: the object', 'B: the structuring element; B̂ is B reflected about its origin', '⊕: dilation'],
  effects: {
    noise: 'Does not remove noise; it makes white specks bigger and fills small black specks.',
    detail: 'Small holes and thin gaps are filled.',
    edges: 'Objects get bigger; their edges move outwards by the element’s radius.',
  },
  whenToUse: 'Use it to bridge small gaps, to join broken parts, and as a building block for closing.',
  sideEffects: 'Objects get bigger and can merge.. Pixels outside the image count as background.',
  python: 'from scipy.ndimage import binary_dilation\nout = binary_dilation(A, structure=B, border_value=0)',
  theoryId: 'unit5/erosion-dilation',
};

export const run: RunFn = (input, width, height, params) => ({
  image: fromBinary(dilate(toBinary(input), width, height, seOf(params))),
  width, height, display: 'clip', kind: 'binary',
});

export const trace: TraceFn = (input, w, h, x, y, params) => morphTrace('dilation', input, w, h, x, y, seOf(params));
