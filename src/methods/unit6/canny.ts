import { canny } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import { peakOf } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'canny',
  name: 'Canny edge detector',
  summary: 'Smooths, finds gradients, thins ridges, and keeps strong edges plus weak ones attached to them.',
  unit: 6,
  family: 'edges',
  input: 'gray',
  operation: 'correlation',
  params: [
    { key: 'sigma', label: 'Smoothing (σ)', explain: 'Standard deviation of the Gaussian blur applied first. 0 means no smoothing.', kind: 'number', min: 0, max: 5, step: 0.1, default: 1.4 },
    { key: 'low', label: 'Low threshold', explain: 'Gradient strength above which a pixel can be an edge if it is connected to a strong one. The gradient is √(gx² + gy²) from 3 × 3 Sobel masks, so it can reach about 1400.', kind: 'number', min: 1, max: 1000, step: 1, default: 30 },
    { key: 'high', label: 'High threshold', explain: 'Gradient strength above which a pixel is certainly an edge. A common choice is two or three times the low threshold.', kind: 'number', min: 1, max: 1000, step: 1, default: 90 },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'edges',
      explain: 'The final edges, the thin ridges before thresholds, or the gradient strength.',
      options: [{ value: 'edges', label: 'Edges' }, { value: 'thin', label: 'After non-maximum suppression' }, { value: 'magnitude', label: 'Gradient strength' }],
    },
  ],
  formula: 'M = \\sqrt{g_x^2 + g_y^2}, \\quad \\alpha = \\arctan(g_y / g_x); \\quad \\text{keep } M \\text{ if it is a local maximum across } \\alpha;\\quad \\text{edge if } M > T_H \\text{ or } (M > T_L \\text{ and connected to such a pixel})',
  symbols: ['g_x, g_y: Sobel gradients of the smoothed image', 'M: gradient strength; α: gradient direction, rounded to one of four directions', 'T_L, T_H: the low and high thresholds', 'Connected means one of the eight neighbours is already an edge'],
  effects: {
    noise: 'Smoothing and the two thresholds keep most noise out; a larger σ keeps more out.',
    detail: 'Weak texture is dropped unless it links up with a strong edge.',
    edges: 'Edges are one pixel thin and mostly continuous.',
  },
  whenToUse: 'Use it as the default edge detector: it gives thin, connected edges and has few false detections when the thresholds are chosen sensibly.',
  sideEffects: 'It has three settings to tune. The one-pixel border of the image is ignored, as in OpenCV. Corners and junctions may have gaps.',
  python: 'edges = cv2.Canny(img, 30, 90, apertureSize=3, L2gradient=True)   # no smoothing; blur the image first for σ > 0',
  theoryId: 'unit6/edge-detection',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const lo = Math.min(Number(params.low), Number(params.high));
  const hi = Math.max(Number(params.low), Number(params.high));
  const r = canny(input, width, height, Number(params.sigma), lo, hi, ctx.border);
  const peak = peakOf(ctx);
  const count = r.edges.reduce((a, v) => a + v, 0);
  if (params.show === 'magnitude') return { image: r.magnitude, width, height, display: 'minmax', kind: 'gray', extras: { note: 'Gradient strength, scaled so the strongest is white.' } };
  if (params.show === 'thin') return { image: Float32Array.from(r.thin, (v) => (v ? peak : 0)), width, height, display: 'clip', kind: 'binary', extras: { note: `${r.thin.reduce((a, v) => a + v, 0)} pixels are local maxima across the gradient direction. The thresholds are applied next.` } };
  return { image: Float32Array.from(r.edges, (v) => (v ? peak : 0)), width, height, display: 'clip', kind: 'binary', extras: { note: `${count} edge pixels with thresholds ${fmt(lo)} and ${fmt(hi)}.` } };
};
