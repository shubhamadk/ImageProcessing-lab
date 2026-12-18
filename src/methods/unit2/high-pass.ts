import { correlate } from '../../core/filter';
import { correlationTrace } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'high-pass',
  name: 'High-pass filter',
  summary: 'Keeps fast changes and drops flat areas; sum-1 kernels sharpen, sum-0 kernels show only edges.',
  unit: 2,
  family: 'sharpening',
  input: 'gray',
  operation: 'correlation',
  params: [
    {
      key: 'kernel', label: 'Kernel', kind: 'select', default: 'sum1',
      explain: 'The sum of the weights decides what happens to flat areas: sum 1 keeps their brightness (a sharpening filter), sum 0 removes them (a pure high-pass).',
      options: [
        { value: 'sum1', label: 'Sum 1: 1, −2, 1 / −2, 5, −2 / 1, −2, 1' },
        { value: 'sum1-strong', label: 'Sum 1: −1 ring, centre 9' },
        { value: 'sum0', label: 'Sum 0: −1 ring, centre 8 (pure high-pass)' },
      ],
    },
  ],
  formula: 'g(x, y) = \\sum_{i}\\sum_{j} w(i, j)\\, f(x + i, y + j), \\quad \\textstyle\\sum w = 1 \\text{ or } 0',
  symbols: ['w: the kernel weights', 'Σw: the sum of the weights; 0 removes flat areas, 1 keeps them'],
  effects: {
    noise: 'Amplifies noise, since noise is high-frequency.',
    detail: 'Fine detail and texture are emphasised.',
    edges: 'Edges are enhanced; with a zero-sum kernel they are all that is left.',
  },
  whenToUse: 'Use a sum-1 kernel to sharpen a photograph. Use a zero-sum kernel to see where the image changes.',
  sideEffects: 'A zero-sum result is signed and mostly near zero, so it is drawn with zero at mid gray. Sharpening kernels can produce halos.',
  python: 'k = np.array([[1, -2, 1], [-2, 5, -2], [1, -2, 1]], dtype=np.float32)\ns = cv2.filter2D(img, -1, k, borderType=cv2.BORDER_REFLECT_101)',
  theoryId: 'unit2/high-pass',
};

const kernels: Record<string, number[][]> = {
  sum1: [[1, -2, 1], [-2, 5, -2], [1, -2, 1]],
  'sum1-strong': [[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]],
  sum0: [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]],
};
const kernelOf = (p: Params) => kernels[String(p.kernel)] ?? kernels.sum1;

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: correlate(input, width, height, kernelOf(params), ctx.border),
  width, height,
  display: params.kernel === 'sum0' ? 'signed-gray' : 'clip',
  kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const t = correlationTrace(input, w, h, x, y, kernelOf(params), 1, ctx.border, peakOf(ctx));
  if (params.kernel === 'sum0') {
    t.steps.pop();
    t.steps.push('This kernel sums to 0, so the response is signed. It is drawn with 0 at mid gray.');
  }
  return t;
};
