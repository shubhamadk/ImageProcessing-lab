import { gradient3x3, prewittKernels, type Combine, type Direction } from '../../core/gradient';
import { correlationTrace, fmt } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'prewitt',
  name: 'Prewitt',
  summary: 'Gradient from two 3 × 3 kernels with equal weights; finds edges, noisy.',
  unit: 2,
  family: 'edges',
  input: 'gray',
  operation: 'correlation',
  params: [
    {
      key: 'direction', label: 'Show', kind: 'select', default: 'both',
      explain: 'Both combines the two directions. The single-direction views show the signed response to vertical or horizontal edges (zero is mid gray).',
      options: [{ value: 'both', label: 'Edge strength' }, { value: 'gx', label: 'Change across columns (gx)' }, { value: 'gy', label: 'Change down rows (gy)' }],
    },
    {
      key: 'combine', label: 'Combine as', kind: 'select', default: 'magnitude',
      explain: 'The exact strength is √(gx² + gy²). The sum |gx| + |gy| is cheaper and close enough for many uses.',
      options: [{ value: 'magnitude', label: '√(gx² + gy²)' }, { value: 'sum-abs', label: '|gx| + |gy|' }],
    },
  ],
  formula: 'M(x, y) = \sqrt{g_x^2 + g_y^2} \;\approx\; |g_x| + |g_y|',
  symbols: ['gx: response of the horizontal-change kernel', 'gy: response of the vertical-change kernel', 'M: edge strength'],
  effects: {
    noise: 'Amplifies noise, though the 3-pixel averaging along the edge helps a little.',
    detail: 'Fine texture shows up as many weak edges.',
    edges: 'Edges are bright, with thickness of about two pixels. Direction is not kept in the magnitude.',
  },
  whenToUse: 'Use it to find where intensity changes quickly. The result is the first step of most edge detectors.',
  sideEffects: 'It is sensitive to noise and gives thick edges. The strength is scaled so the strongest edge is white.',
  python: 'gx = cv2.filter2D(img.astype(np.float32), -1, np.array([[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]], np.float32))',
  theoryId: 'unit2/gradient-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => ({
  image: gradient3x3(input, width, height, prewittKernels, ctx.border, params.combine as Combine, params.direction as Direction),
  width, height,
  display: params.direction === 'both' ? 'abs-minmax' : 'signed-gray',
  kind: 'gray',
});

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const gxT = correlationTrace(input, w, h, x, y, prewittKernels.gx, 1, ctx.border, peakOf(ctx));
  const gyT = correlationTrace(input, w, h, x, y, prewittKernels.gy, 1, ctx.border, peakOf(ctx));
  const gx = gxT.raw, gy = gyT.raw;
  const steps = [...gxT.steps.slice(0, -1).map((s) => 'gx — ' + s), ...gyT.steps.slice(0, -1).map((s) => 'gy — ' + s)];
  let raw = gx;
  if (params.direction === 'gy') raw = gy;
  else if (params.direction === 'both') {
    raw = params.combine === 'sum-abs' ? Math.abs(gx) + Math.abs(gy) : Math.hypot(gx, gy);
    steps.push(params.combine === 'sum-abs' ? `M = |gx| + |gy| = ${fmt(Math.abs(gx))} + ${fmt(Math.abs(gy))} = ${fmt(raw)}` : `M = √(gx² + gy²) = √(${fmt(gx)}² + ${fmt(gy)}²) = ${fmt(raw)}`);
  }
  steps.push('The picture is scaled for display (strongest value white, or zero at mid gray for a single direction), so the shown gray level is not this raw number.');
  return { x, y, input: gxT.input, neighbourhood: gxT.neighbourhood, kernel: prewittKernels.gx, steps, raw };
};
