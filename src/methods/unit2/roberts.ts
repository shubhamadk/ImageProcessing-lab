import { combineGradient, robertsPair, robertsKernels, type Combine, type Direction } from '../../core/gradient';
import { samplePixel } from '../../core/image';
import { borderNote, fmt } from '../../core/trace';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'roberts',
  name: 'Roberts cross',
  summary: 'Gradient from two 2 × 2 diagonal differences; very fast, very noisy.',
  unit: 2,
  family: 'edges',
  input: 'gray',
  operation: 'correlation',
  params: [
    {
      key: 'direction', label: 'Show', kind: 'select', default: 'both',
      explain: 'Both combines the two diagonal differences. The single views show each one, signed (zero is mid gray).',
      options: [{ value: 'both', label: 'Edge strength' }, { value: 'gx', label: 'Difference f(x, y) − f(x + 1, y + 1)' }, { value: 'gy', label: 'Difference f(x + 1, y) − f(x, y + 1)' }],
    },
    {
      key: 'combine', label: 'Combine as', kind: 'select', default: 'magnitude',
      explain: 'The exact strength is √(gx² + gy²). The sum |gx| + |gy| is cheaper.',
      options: [{ value: 'magnitude', label: '√(gx² + gy²)' }, { value: 'sum-abs', label: '|gx| + |gy|' }],
    },
  ],
  formula: 'g_x = f(x, y) - f(x+1, y+1), \\quad g_y = f(x+1, y) - f(x, y+1), \\quad M = \\sqrt{g_x^2 + g_y^2}',
  symbols: ['gx, gy: the two diagonal differences', 'M: edge strength'],
  effects: {
    noise: 'Very sensitive: each value uses only four pixels, so there is no averaging.',
    detail: 'Picks up the finest detail, including noise.',
    edges: 'Gives thin edges, but they sit half a pixel off because the kernels are 2 × 2.',
  },
  whenToUse: 'Use it to study the idea of a gradient on clean, sharp images, or when speed matters most.',
  sideEffects: 'The output is shifted by half a pixel and is much noisier than Prewitt or Sobel. The strength is scaled so the strongest edge is white.',
  python: 'gx = img[:-1, :-1] - img[1:, 1:]   # f(x, y) - f(x + 1, y + 1)\ngy = img[:-1, 1:] - img[1:, :-1]    # f(x + 1, y) - f(x, y + 1)',
  theoryId: 'unit2/gradient-filters',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const { gx, gy } = robertsPair(input, width, height, ctx.border);
  return {
    image: combineGradient(gx, gy, params.combine as Combine, params.direction as Direction),
    width, height,
    display: params.direction === 'both' ? 'abs-minmax' : 'signed-gray',
    kind: 'gray',
  };
};

export const trace: TraceFn = (input, w, h, x, y, params, ctx) => {
  const img = { width: w, height: h, data: input };
  const a = input[y * w + x], b = samplePixel(img, x + 1, y, ctx.border), c = samplePixel(img, x, y + 1, ctx.border), d = samplePixel(img, x + 1, y + 1, ctx.border);
  const gx = a - d, gy = b - c;
  const steps: string[] = [];
  const note = borderNote(w, h, x, y, 2, ctx.border);
  if (note) steps.push('Border: the pixels to the right and below may lie outside the image and are supplied by the border rule.');
  steps.push(`Pixels: f(x, y) = ${fmt(a)}, f(x+1, y) = ${fmt(b)}, f(x, y+1) = ${fmt(c)}, f(x+1, y+1) = ${fmt(d)}`, `gx = ${fmt(a)} − ${fmt(d)} = ${fmt(gx)}`, `gy = ${fmt(b)} − ${fmt(c)} = ${fmt(gy)}`);
  let raw = gx;
  if (params.direction === 'gy') raw = gy;
  else if (params.direction === 'both') {
    raw = params.combine === 'sum-abs' ? Math.abs(gx) + Math.abs(gy) : Math.hypot(gx, gy);
    steps.push(params.combine === 'sum-abs' ? `M = |gx| + |gy| = ${fmt(raw)}` : `M = √(gx² + gy²) = ${fmt(raw)}`);
  }
  steps.push('The picture is scaled for display, so the shown gray level is not this raw number.');
  return { x, y, input: a, neighbourhood: [[a, b], [c, d]], kernel: robertsKernels.gx, steps, raw };
};
