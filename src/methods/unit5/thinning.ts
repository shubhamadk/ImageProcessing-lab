import { fromBinary, thin, toBinary } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'thinning',
  name: 'Thinning',
  summary: 'Peels objects down to one-pixel-wide lines without breaking them.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [{ key: 'passes', label: 'Passes (at most)', explain: 'One pass applies all eight templates once. The process stops earlier if nothing changes.', kind: 'int', min: 1, max: 200, step: 1, default: 100 }],
  formula: 'A \\otimes B = A - (A \\circledast B), \\qquad A \\otimes \\{B\\} = (\\dots((A \\otimes B^1) \\otimes B^2)\\dots) \\otimes B^8',
  symbols: ['A: the object', 'B¹ … B⁸: eight templates that find removable edge pixels, each turned 45° from the last', '⊛: hit-or-miss transform', 'The eight templates are applied in turn, and the whole sequence is repeated until nothing changes'],
  effects: {
    noise: 'Small bumps on the outline turn into short spurs; pruning removes them.',
    detail: 'Fine detail turns into branches.',
    edges: 'Outlines are removed; only the centre lines are left.',
  },
  whenToUse: 'Use it to reduce objects such as strokes or roads to lines, for example before counting branches or recognising characters.',
  sideEffects: 'Spurs appear where the outline is irregular. The result is thinner than the object but not always exactly the medial axis; compare with the skeleton.',
  python: 'from skimage.morphology import thin\nout = thin(A)   # different template order, so results can differ slightly',
  theoryId: 'unit5/thinning-thickening',
};

export const run: RunFn = (input, width, height, params) => {
  const r = thin(toBinary(input), width, height, Number(params.passes));
  return { image: fromBinary(r.image), width, height, display: 'clip', kind: 'binary', extras: { note: `${r.passes} pass${r.passes === 1 ? '' : 'es'} changed the image.` } };
};
