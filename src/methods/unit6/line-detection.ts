import { correlate } from '../../core/filter';
import { fmt } from '../../core/trace';
import { LINE_KERNELS, type LineDirection } from '../../core/segmentation';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'line-detection',
  name: 'Line detection',
  summary: 'Four 3 × 3 masks that respond to one-pixel-wide lines in one direction each.',
  unit: 6,
  family: 'detection',
  input: 'gray',
  operation: 'correlation',
  params: [
    {
      key: 'direction', label: 'Direction', kind: 'select', default: 'any',
      explain: 'Which mask to use. "Any" takes the strongest response of the four at each pixel.',
      options: [{ value: 'any', label: 'Any (strongest of the four)' }, { value: 'horizontal', label: 'Horizontal' }, { value: 'plus45', label: '+45°' }, { value: 'vertical', label: 'Vertical' }, { value: 'minus45', label: '−45°' }],
    },
    { key: 'percent', label: 'Threshold (% of the largest response)', explain: 'A pixel is marked when its response is at least this percentage of the largest response in the image.', kind: 'number', min: 10, max: 100, step: 1, default: 60 },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'lines',
      explain: 'Detected line pixels as black and white, or the response itself (negative values are shown as zero, since only positive responses mean a line).',
      options: [{ value: 'lines', label: 'Detected lines' }, { value: 'response', label: 'Response' }],
    },
  ],
  formula: 'R_k = \\sum_{i=1}^{9} w_i^{(k)} z_i, \\qquad \\text{marked if } R_k \\ge T \\text{ for the chosen mask}',
  symbols: ['w^(k): mask k, with 2 along the line direction and −1 elsewhere (weights sum to 0)', 'z: the nine gray levels under the mask', 'T: the threshold'],
  effects: {
    noise: 'Responds to noise pixels about as much as to short line pieces.',
    detail: 'Picks out thin lines of the chosen direction; thicker lines respond weakly.',
    edges: 'Step edges give a weaker response than thin lines, and only one-pixel-wide lines respond fully.',
  },
  whenToUse: 'Use it to find thin lines of known direction, such as one-pixel wires or scratches.',
  sideEffects: 'Only lines about one pixel wide respond strongly. For thicker lines, smooth first, or use the Hough transform.',
  python: 'masks = {"horizontal": [[-1, -1, -1], [2, 2, 2], [-1, -1, -1]], "vertical": [[-1, 2, -1], [-1, 2, -1], [-1, 2, -1]]}\nR = cv2.filter2D(img.astype(np.float32), -1, np.array(masks["horizontal"], np.float32))',
  theoryId: 'unit6/point-line-detection',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const dir = params.direction as LineDirection;
  const keys = dir === 'any' ? (Object.keys(LINE_KERNELS) as (keyof typeof LINE_KERNELS)[]) : [dir];
  const responses = keys.map((k) => correlate(input, width, height, LINE_KERNELS[k], ctx.border));
  const R = new Float32Array(width * height);
  for (let i = 0; i < R.length; i++) R[i] = Math.max(0, ...responses.map((r) => r[i]));
  const max = R.reduce((m, v) => Math.max(m, v), 0);
  if (params.show === 'response') return { image: R, width, height, display: 'minmax', kind: 'gray', extras: { note: `Largest response ${fmt(Number(max.toFixed(2)))}.` } };
  const T = (Number(params.percent) / 100) * max;
  const out = Float32Array.from(R, (v) => (max > 0 && v >= T ? peakOf(ctx) : 0));
  return { image: out, width, height, display: 'clip', kind: 'binary', extras: { note: `T = ${fmt(Number(T.toFixed(2)))} (${params.percent}% of the largest response ${fmt(Number(max.toFixed(2)))}).` } };
};
