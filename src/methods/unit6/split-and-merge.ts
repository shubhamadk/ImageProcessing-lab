import { splitAndMerge } from '../../core/segmentation';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'split-and-merge',
  name: 'Split and merge',
  summary: 'Splits the image into quarters until each block is uniform, then merges neighbouring blocks that are alike.',
  unit: 6,
  family: 'regions',
  input: 'gray',
  params: [
    { key: 'T', label: 'Tolerance (T)', explain: 'A block, or a merged region, counts as uniform if its brightest and darkest pixels differ by at most T.', kind: 'number', min: 1, max: 100, step: 1, default: 25 },
    {
      key: 'minSize', label: 'Smallest block', kind: 'select', default: '4',
      explain: 'Blocks are not split below this side length, even if they are not uniform.',
      options: [{ value: '2', label: '2 × 2' }, { value: '4', label: '4 × 4' }, { value: '8', label: '8 × 8' }, { value: '16', label: '16 × 16' }],
    },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'merged',
      explain: 'Each region or block is drawn in its own average gray level. Compare the result after splitting alone with the result after merging.',
      options: [{ value: 'merged', label: 'After merging' }, { value: 'split', label: 'After splitting only' }],
    },
  ],
  formula: 'P(R) = \\text{TRUE if } \\max_R f - \\min_R f \\le T; \\quad \\text{split } R \\text{ if } P(R) = \\text{FALSE}; \\quad \\text{merge } R_i, R_j \\text{ if } P(R_i \\cup R_j) = \\text{TRUE}',
  symbols: ['R: a region (a square block, or a merged group of blocks)', 'P: the uniformity test', 'T: the tolerance', 'Splitting divides a block into four equal quarters (a quadtree)'],
  effects: {
    noise: 'Noise raises the range of every block, so a noisy image splits into many small blocks; smooth first.',
    detail: 'Detail smaller than the smallest block is averaged away.',
    edges: 'Region borders follow block borders, so diagonal and curved edges look stair-stepped.',
  },
  whenToUse: 'Use it to divide an image into regions of similar gray level when no seed points are known.',
  sideEffects: 'Slow on noisy images. The result depends on the order in which blocks are merged, and borders are blocky.',
  python: 'def split(img, x, y, w, h, T, min_size):\n    r = img[y:y+h, x:x+w]\n    if r.max() - r.min() <= T or w <= min_size or h <= min_size:\n        return [(x, y, w, h)]\n    w2, h2 = w // 2, h // 2\n    return sum([split(img, x + dx, y + dy, ww, hh, T, min_size) for dx, ww in ((0, w2), (w2, w - w2)) for dy, hh in ((0, h2), (h2, h - h2))], [])',
  theoryId: 'unit6/split-and-merge',
};

export const run: RunFn = (input, width, height, params) => {
  const r = splitAndMerge(input, width, height, Number(params.T), Number(params.minSize));
  const blockMeans = new Float32Array(width * height);
  const sum = new Map<number, [number, number]>();
  for (let i = 0; i < blockMeans.length; i++) { const b = r.blockMap[i]; const e = sum.get(b) ?? [0, 0]; e[0] += input[i]; e[1]++; sum.set(b, e); }
  for (let i = 0; i < blockMeans.length; i++) { const e = sum.get(r.blockMap[i])!; blockMeans[i] = e[0] / e[1]; }
  return {
    image: params.show === 'split' ? blockMeans : r.means, width, height, display: 'clip', kind: 'gray',
    extras: { note: `${r.blocks.toLocaleString('en')} blocks after splitting, ${r.regions.toLocaleString('en')} regions after merging.`, blocks: r.blocks, regions: r.regions },
  };
};
