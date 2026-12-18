import { dilate, erode, fromBinary, subtract, toBinary } from '../../core/morphology';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'morphological-gradient',
  name: 'Morphological gradient',
  summary: 'Dilation minus erosion: a thick outline of every object.',
  unit: 5,
  family: 'morphology',
  input: 'binary',
  params: seParams(),
  formula: 'g = (A \\oplus B) - (A \\ominus B)',
  symbols: ['A: the object; B: the structuring element', 'The result is the band of pixels that dilation adds plus the band that erosion removes'],
  effects: {
    noise: 'Every speck becomes a ring, so noise shows up clearly.',
    detail: 'Outlines follow all detail larger than the element.',
    edges: 'Edges become a band about as thick as the element.',
  },
  whenToUse: 'Use it to outline objects with a thickness you control through the element.',
  sideEffects: 'Thicker than boundary extraction, which uses erosion only. Pixels outside the image count as background.',
  python: 'out = binary_dilation(A, B) & ~binary_erosion(A, B)',
  theoryId: 'unit5/opening-closing',
};

export const run: RunFn = (input, width, height, params) => {
  const A = toBinary(input), B = seOf(params);
  return { image: fromBinary(subtract(dilate(A, width, height, B), erode(A, width, height, B))), width, height, display: 'clip', kind: 'binary' };
};
