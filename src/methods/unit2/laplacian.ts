import { correlate } from '../../core/filter';
import { correlationTrace, fmt, roundClipStep } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'laplacian',
  name: 'Laplacian',
  summary: 'Second-derivative filter; marks fast changes, and subtracting it sharpens.',
  unit: 2,
  family: 'sharpening',
  input: 'gray',
  operation: 'correlation',
  params: [
    {
      key: 'neighbours', label: 'Kernel', kind: 'select', default: 'four',
      explain: 'Four neighbours uses up, down, left and right. Eight neighbours adds the diagonals, which responds to diagonal edges too.',
      options: [{ value: 'four', label: '4-neighbour (centre −4)' }, { value: 'eight', label: '8-neighbour (centre −8)' }],
    },
    {
      key: 'output', label: 'Show', kind: 'select', default: 'sharpened',
      explain: 'Sharpened shows f − ∇²f. Laplacian shows the filter response itself, which has negative values (zero is mid gray).',
      options: [{ value: 'sharpened', label: 'Sharpened image' }, { value: 'laplacian', label: 'Laplacian response' }],
    },
  ],
  formula: 'g(x, y) = f(x, y) + c\\, \\nabla^2 f(x, y), \\quad c = -1 \\text{ when the kernel centre is negative}',
  symbols: ['∇²f: the Laplacian of f, from the kernel', 'c: −1 for a kernel with a negative centre, +1 for a positive centre', 'g: sharpened output'],
  effects: {
    noise: 'Strongly amplifies noise, because it responds to any rapid change.',
    detail: 'Fine detail and texture are emphasised.',
    edges: 'Responds with a positive and a negative band on each side of an edge; sharpening makes edges crisper.',
  },
  whenToUse: 'Use it to sharpen a soft image that has little noise, or to see where intensity changes quickly.',
  sideEffects: 'Noise is amplified. The raw response is signed, so it is shown with zero at mid gray. Sharpening can create bright and dark halos along edges.',
  python: 'k = np.array([[0, 1, 0], [1, -4, 1], [0, 1, 0]], dtype=np.float32)\nlap = cv2.filter2D(img.astype(np.float32), -1, k, borderType=cv2.BORDER_REFLECT_101)\nsharp = np.clip(img - lap, 0, 255)',
  theoryId: 'unit2/laplacian',
};

const K4 = [[0, 1, 0], [1, -4, 1], [0, 1, 0]];
const K8 = [[1, 1, 1], [1, -8, 1], [1, 1, 1]];
const kernelOf = (p: Params) => (p.neighbours === 'eight' ? K8 : K4);

export const run: RunFn = (input, width, height, params, ctx) => {
  const lap = correlate(input, width, height, kernelOf(params), ctx.border);
  if (params.output === 'laplacian') return { image: lap, width, height, display: 'signed-gray', kind: 'gray' };
  const out = new Float32Array(input.length);
  for (let i = 0; i < out.length; i++) out[i] = input[i] - lap[i];
  return { image: out, width, height, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const t = correlationTrace(input, w, h, x, y, kernelOf(params), 1, ctx.border, peakOf(ctx));
  if (params.output === 'laplacian') {
    t.steps.pop();
    t.steps.push('This is the Laplacian response. It is signed, and is drawn with 0 at mid gray.');
    return t;
  }
  const lap = t.raw;
  t.steps.pop();
  t.steps.push(`∇²f = ${fmt(lap)}`, `g = f − ∇²f = ${t.input} − (${fmt(lap)}) = ${fmt(t.input - lap)}`);
  t.raw = t.input - lap;
  t.steps.push(roundClipStep(t.raw, peakOf(ctx)));
  return t;
};
