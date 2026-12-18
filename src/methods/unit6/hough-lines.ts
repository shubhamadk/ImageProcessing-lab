import { canny, drawLines, houghLines } from '../../core/segmentation';
import { fmt } from '../../core/trace';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'hough-lines',
  name: 'Hough transform (lines)',
  summary: 'Every edge pixel votes for all lines through it; the lines with the most votes are drawn.',
  unit: 6,
  family: 'hough',
  input: 'gray',
  params: [
    { key: 'sigma', label: 'Edge smoothing (σ)', explain: 'Smoothing before the edge detector (Canny) that finds the edge pixels.', kind: 'number', min: 0, max: 4, step: 0.1, default: 1.2 },
    { key: 'low', label: 'Edge low threshold', explain: 'Low threshold of the Canny edge detector.', kind: 'number', min: 1, max: 500, step: 1, default: 30 },
    { key: 'high', label: 'Edge high threshold', explain: 'High threshold of the Canny edge detector.', kind: 'number', min: 1, max: 500, step: 1, default: 90 },
    { key: 'theta', label: 'Angle step (°)', explain: 'Spacing of the angles tried. Smaller steps find the direction more precisely but spread the votes more thinly.', kind: 'number', min: 0.5, max: 5, step: 0.5, default: 1 },
    { key: 'votes', label: 'Minimum votes', explain: 'A line needs at least this many edge pixels on it. Raise it to keep only long lines.', kind: 'int', min: 5, max: 1000, step: 5, default: 80 },
    { key: 'maxLines', label: 'Most lines to draw', explain: 'Only the strongest lines up to this number are drawn.', kind: 'int', min: 1, max: 30, step: 1, default: 6 },
    {
      key: 'show', label: 'Show', kind: 'select', default: 'lines',
      explain: 'The detected lines drawn over a dimmed copy of the image, or the edge pixels that voted.',
      options: [{ value: 'lines', label: 'Lines over the image' }, { value: 'edges', label: 'Edge pixels (the voters)' }],
    },
  ],
  formula: '\\rho = x\\cos\\theta + y\\sin\\theta, \\qquad A(\\rho, \\theta) \\leftarrow A(\\rho, \\theta) + 1 \\;\\text{ for every edge pixel and every } \\theta',
  symbols: ['(x, y): an edge pixel; the origin is the top-left corner, x to the right, y downward', 'ρ: distance from the origin to the line', 'θ: angle of the line’s normal in degrees (0° is a vertical line, 90° a horizontal one)', 'A: the accumulator; its local maxima are the lines'],
  effects: {
    noise: 'Isolated noise pixels add only a few votes spread over many lines, so they are ignored; the method is robust to noise and to gaps.',
    detail: 'Only straight structures matter; other detail does not change the result.',
    edges: 'Collinear edge pixels all vote for the same (ρ, θ), even with gaps, so broken lines are found whole.',
  },
  whenToUse: 'Use it to find straight lines such as road markings, page edges or building outlines, after an edge detector.',
  sideEffects: 'Detects infinite lines, not segments. Several nearby lines can be found for one thick edge. The edge detector settings matter as much as the Hough ones.',
  python: 'edges = cv2.Canny(img, 30, 90)\nlines = cv2.HoughLines(edges, 1, np.pi / 180, 80)   # (rho, theta) pairs',
  theoryId: 'unit6/hough-transform',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const lo = Math.min(Number(params.low), Number(params.high));
  const hi = Math.max(Number(params.low), Number(params.high));
  const { edges } = canny(input, width, height, Number(params.sigma), lo, hi, ctx.border);
  const H = houghLines(edges, width, height, Number(params.theta), 1, Number(params.votes), Number(params.maxLines));
  const nEdges = edges.reduce((a, v) => a + v, 0);
  const list = H.lines.slice(0, 5).map((l) => `ρ = ${fmt(l.rho)}, θ = ${fmt(l.theta)}°, ${l.votes} votes`).join('; ');
  let acc = 0;
  for (const v of H.accumulator) if (v > acc) acc = v;
  const peak = ctx.levels - 1;
  const base = params.show === 'edges'
    ? Float32Array.from(edges, (v) => (v ? peak : 0))
    : (() => {
        const lines = drawLines(H.lines, width, height);
        return Float32Array.from(input, (v, i) => (lines[i] ? peak : v * 0.5));
      })();
  return {
    image: base, width, height, display: 'clip', kind: 'gray',
    extras: {
      note: `${nEdges.toLocaleString('en')} edge pixels voted. ${H.lines.length} line${H.lines.length === 1 ? '' : 's'} found${list ? `: ${list}` : ''}${H.lines.length > 5 ? ', …' : ''}. Largest vote count in the accumulator: ${acc}.`,
      secondary: {
        label: `Hough accumulator: ρ down (−${Math.ceil(Math.hypot(width, height))} to ${Math.ceil(Math.hypot(width, height))}), θ across (0° to 180°). Bright spots are lines with many votes.`,
        image: Float32Array.from(H.accumulator), width: H.nTheta, height: H.nRho, display: 'minmax',
      },
    },
  };
};
