import { at, peakOf, pointTrace } from '../shared';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'threshold',
  name: 'Thresholding',
  summary: 'Turns the image into black and white by one cut-off level.',
  unit: 2,
  family: 'point-operations',
  input: 'gray',
  operation: 'point',
  params: [{ key: 'T', label: 'Threshold (T)', explain: 'Pixels at or above T become white; the rest become black.', kind: 'int', min: 0, max: 255, step: 1, default: 128 }],
  formula: 's = \\begin{cases} L - 1 & r \\ge T \\\\ 0 & r < T \\end{cases}',
  symbols: ['r: input gray level', 's: output gray level', 'T: threshold', 'L: number of gray levels'],
  effects: {
    noise: 'Noise near the threshold flips pixels at random, giving speckle.',
    detail: 'All gray detail is lost; only the black/white split remains.',
    edges: 'Edges become sharp steps, but only where the two sides straddle T.',
  },
  whenToUse: 'Use it to separate an object from its background when their gray levels differ clearly.',
  sideEffects: 'A single global T fails under uneven lighting. Automatic choices of T come in Unit 6.',
  python: '_, s = cv2.threshold(img, T, 255, cv2.THRESH_BINARY)  # cv2 uses r > T, so pass T - 1 to match r >= T',
  theoryId: 'unit2/thresholding',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const T = Number(params.T);
  const peak = peakOf(ctx);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i] >= T ? peak : 0;
  return { image: out, width, height, display: 'clip', kind: 'binary' };
};

export const trace: TraceFn = (input, w, _h, x, y, params, ctx) => {
  const r = at(input, w, x, y);
  const T = Number(params.T);
  const peak = peakOf(ctx);
  const raw = r >= T ? peak : 0;
  return pointTrace(x, y, r, [`Compare r = ${r} with T = ${T}: r ${r >= T ? '≥' : '<'} T, so s = ${raw}`], raw, peak);
};
