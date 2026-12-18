import { fromBinary, reconstructFromSkeleton, skeleton, toBinary, equal } from '../../core/morphology';
import { seOf, seParams } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'skeleton',
  name: 'Skeleton',
  summary: 'The thin “backbone” of an object by Lantuéjoul’s formula; the object can be rebuilt from it.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [
    ...seParams('square', 3).filter((p) => p.key !== 'size'),
    {
      key: 'show', label: 'Show', kind: 'select', default: 'skeleton',
      explain: 'The skeleton as black and white, the same skeleton with its pieces S₀, S₁, … in different gray levels, or the object rebuilt from the pieces.',
      options: [{ value: 'skeleton', label: 'Skeleton' }, { value: 'pieces', label: 'Pieces S₀, S₁, … by gray level' }, { value: 'rebuilt', label: 'Object rebuilt from the skeleton' }],
    },
  ],
  formula: 'S(A) = \\bigcup_{k=0}^{K} S_k(A), \\quad S_k(A) = (A \\ominus kB) - \\big[(A \\ominus kB) \\circ B\\big], \\qquad A = \\bigcup_{k=0}^{K} \\big(S_k(A) \\oplus kB\\big)',
  symbols: ['A ⊖ kB: A eroded k times by B', 'S_k(A): the points that opening by B removes after k erosions', 'K: the last k before A ⊖ kB becomes empty', 'S_k ⊕ kB: S_k dilated k times by B (used to rebuild A)'],
  effects: {
    noise: 'Every irregularity of the outline grows a branch, so noisy outlines give a bushy skeleton.',
    detail: 'Shape features show as branches and loops.',
    edges: 'Outlines are removed; only the centre lines remain.',
  },
  whenToUse: 'Use it to represent a shape by its centre lines, or to compress a shape: the pieces S_k and K are enough to rebuild it.',
  sideEffects: 'The skeleton from this formula may be disconnected. Clean up noisy outlines first. Pixels outside the image count as background.',
  python: 'from skimage.morphology import skeletonize   # connected-skeleton algorithm, differs from Lantuéjoul\'s formula\nsk = skeletonize(A)',
  theoryId: 'unit5/skeletons',
};

export const run: RunFn = (input, width, height, params) => {
  const A = toBinary(input);
  const B = seOf({ ...params, size: 3 });
  const { skeleton: sk, subsets, K } = skeleton(A, width, height, B);
  const exact = equal(reconstructFromSkeleton(subsets, width, height, B), A);
  const note = `K = ${K}: the object vanishes after ${K + 1} erosions. ${subsets.length} pieces, ${sk.reduce((a, v) => a + v, 0)} skeleton pixels. Rebuilding from the pieces ${exact ? 'gives the object exactly' : 'does not give the object exactly'}.`;
  if (params.show === 'rebuilt') return { image: fromBinary(reconstructFromSkeleton(subsets, width, height, B)), width, height, display: 'clip', kind: 'binary', extras: { note } };
  if (params.show === 'pieces') {
    const out = new Float32Array(width * height);
    subsets.forEach((s, k) => s.forEach((v, i) => { if (v) out[i] = Math.round(255 - (k * 175) / Math.max(1, K)); }));
    return { image: out, width, height, display: 'clip', kind: 'gray', extras: { note: note + ' Brightest is S₀ (the outer parts); darker pieces come from deeper erosions.' } };
  }
  return { image: fromBinary(sk), width, height, display: 'clip', kind: 'binary', extras: { note } };
};
