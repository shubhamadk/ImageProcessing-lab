import { regionGrow } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'region-growing',
  name: 'Region growing',
  summary: 'Starts at a seed pixel and adds neighbours whose gray level is close to the seed’s.',
  unit: 6,
  family: 'regions',
  input: 'gray',
  params: [
    { key: 'seedX', label: 'Seed x (column)', explain: 'Column of the seed pixel. Use the pixel inspector to read coordinates off the image. A value outside the image is moved to the nearest edge pixel.', kind: 'int', min: 0, max: 4095, step: 1, default: 256 },
    { key: 'seedY', label: 'Seed y (row)', explain: 'Row of the seed pixel, counted from the top.', kind: 'int', min: 0, max: 4095, step: 1, default: 192 },
    { key: 'T', label: 'Tolerance (T)', explain: 'A neighbour joins the region if its gray level is within T of the seed’s gray level.', kind: 'number', min: 0, max: 100, step: 1, default: 20 },
    {
      key: 'connectivity', label: 'Connectivity', kind: 'select', default: '8',
      explain: '4-connected growth moves along edges only. 8-connected growth also moves diagonally and can leak through thin gaps.',
      options: [{ value: '8', label: '8-connected' }, { value: '4', label: '4-connected' }],
    },
  ],
  formula: 'P(R):\\; |f(x,y) - f(x_s, y_s)| \\le T \\;\\text{ for a neighbour of the region, then add it}',
  symbols: ['(x_s, y_s): the seed pixel', 'T: the tolerance', 'The region grows until no neighbour satisfies the test'],
  effects: {
    noise: 'Noise inside the object can stop the growth or make holes; smooth first.',
    detail: 'The region follows all pixels within the tolerance, however fine.',
    edges: 'The region stops at edges larger than T, and leaks through any gap where the gray level changes slowly.',
  },
  whenToUse: 'Use it to pick out one connected region from a seed point, such as a tumour or a single object.',
  sideEffects: 'The result depends on the seed value, since every pixel is compared with the seed and not with its neighbours. A seed on noise gives a poor region.',
  python: 'from collections import deque\nseed_val = img[sy, sx]\nregion = np.zeros(img.shape, bool); region[sy, sx] = True\nq = deque([(sy, sx)])\nwhile q:\n    y, x = q.popleft()\n    for dy in (-1, 0, 1):\n        for dx in (-1, 0, 1):\n            ny, nx = y + dy, x + dx\n            if 0 <= ny < h and 0 <= nx < w and not region[ny, nx] and abs(int(img[ny, nx]) - int(seed_val)) <= T:\n                region[ny, nx] = True; q.append((ny, nx))',
  theoryId: 'unit6/region-growing',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const sx = Math.min(width - 1, Math.max(0, Math.round(Number(params.seedX))));
  const sy = Math.min(height - 1, Math.max(0, Math.round(Number(params.seedY))));
  const mask = regionGrow(input, width, height, sx, sy, Number(params.T), params.connectivity === '4' ? 4 : 8);
  const n = mask.reduce((a, v) => a + v, 0);
  return {
    image: Float32Array.from(mask, (v) => (v ? peakOf(ctx) : 0)), width, height, display: 'clip', kind: 'binary',
    extras: { note: `Seed (${sx}, ${sy}) has gray level ${fmt(Number(input[sy * width + sx].toFixed(2)))}. Region size: ${n} pixels (${((100 * n) / (width * height)).toFixed(1)}% of the image).` },
  };
};
