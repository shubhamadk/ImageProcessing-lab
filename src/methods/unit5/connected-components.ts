import { label, toBinary } from '../../core/morphology';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'connected-components',
  name: 'Connected components',
  summary: 'Labels each group of touching object pixels with its own gray level.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [
    {
      key: 'connectivity', label: 'Connectivity', kind: 'select', default: '8',
      explain: '4-connected pixels touch along an edge. 8-connected pixels also count diagonal neighbours, so objects joined only at a corner are one object.',
      options: [{ value: '8', label: '8-connected' }, { value: '4', label: '4-connected' }],
    },
  ],
  formula: 'A_i \\subseteq A: \\quad \\text{every pixel of } A_i \\text{ is connected to every other, and none to a pixel outside } A_i',
  symbols: ['A: the object pixels', 'A₁, A₂, …: the connected components', 'Two pixels are connected if a path of neighbouring object pixels joins them'],
  effects: {
    noise: 'Every speck is a component of its own, so the count rises sharply with noise.',
    detail: 'Each separate part gets a label.',
    edges: 'Not changed: the labels follow the object outlines exactly.',
  },
  whenToUse: 'Use it to count objects, to measure each one separately, or to remove components below a size.',
  sideEffects: 'The count changes with the choice of connectivity. Gray levels are assigned in scan order and spread out for visibility; they carry no meaning beyond telling objects apart.',
  python: 'from skimage.measure import label\nlabels = label(A, connectivity=2)   # 2 = 8-connected, 1 = 4-connected',
  theoryId: 'unit5/connected-components',
};

export const run: RunFn = (input, width, height, params) => {
  const { labels, count } = label(toBinary(input), width, height, params.connectivity === '4' ? 4 : 8);
  // spread the labels over 60…255 with a fixed multiplier so neighbouring labels look different
  const out = Float32Array.from(labels, (l) => (l === 0 ? 0 : 60 + ((l * 71) % 196)));
  return { image: out, width, height, display: 'clip', kind: 'gray', extras: { note: `${count} component${count === 1 ? '' : 's'} (${params.connectivity === '4' ? 4 : 8}-connected). Each is drawn in its own gray level.`, count } };
};
