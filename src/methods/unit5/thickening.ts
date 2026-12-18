import { fromBinary, thicken, toBinary } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'thickening',
  name: 'Thickening',
  summary: 'Grows objects by thinning the background, without merging them.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [{ key: 'passes', label: 'Passes (at most)', explain: 'One pass applies all eight templates once to the background. Fewer passes stop sooner, leaving thinner growth. With many passes objects grow until they meet.', kind: 'int', min: 1, max: 200, step: 1, default: 3 }],
  formula: 'A \\odot B = A \\cup (A \\circledast B) = \\left( A^c \\otimes B \\right)^c',
  symbols: ['A: the object; Aᶜ: the background', 'B: the same eight templates as thinning', 'Thickening the object is thinning the background'],
  effects: {
    noise: 'Small dark holes close; specks grow slightly.',
    detail: 'Objects swell and gaps between them narrow.',
    edges: 'Outlines move outwards, keeping a gap between neighbouring objects.',
  },
  whenToUse: 'Use it to enlarge objects slightly while keeping them apart, which a plain dilation would not do.',
  sideEffects: 'With many passes the background shrinks to thin lines that separate the objects (the skeleton of the background).',
  python: 'from skimage.morphology import thin\nout = ~thin(~A)',
  theoryId: 'unit5/thinning-thickening',
};

export const run: RunFn = (input, width, height, params) => {
  const r = thicken(toBinary(input), width, height, Number(params.passes));
  return { image: fromBinary(r.image), width, height, display: 'clip', kind: 'binary', extras: { note: `${r.passes} pass${r.passes === 1 ? '' : 'es'} changed the image.` } };
};
