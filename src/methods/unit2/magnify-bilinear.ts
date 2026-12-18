import { bilinear } from '../../core/resample';
import { fmt } from '../../core/trace';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'magnify-bilinear',
  name: 'Magnify by bilinear interpolation',
  summary: 'Enlarges by blending the four nearest pixels; smooth but slightly soft.',
  unit: 2,
  family: 'magnification',
  input: 'gray',
  operation: 'point',
  params: [{ key: 'factor', label: 'Factor', explain: 'How many times larger the image becomes in each direction.', kind: 'int', min: 2, max: 4, step: 1, default: 2 }],
  formula: 'g = (1-a)(1-b)\\, f_{00} + a(1-b)\\, f_{10} + (1-a)b\\, f_{01} + ab\\, f_{11}',
  symbols: ['f₀₀, f₁₀, f₀₁, f₁₁: the four nearest input pixels', 'a, b: how far the output point lies from f₀₀ across and down, from 0 to 1', 'g: output value'],
  effects: {
    noise: 'Noise is smoothed slightly and enlarged.',
    detail: 'No new detail is created, but gaps are filled smoothly.',
    edges: 'Edges become soft ramps instead of staircases.',
  },
  whenToUse: 'Use it for photographs, where smooth enlargement looks more natural than blocks.',
  sideEffects: 'It blurs edges. Original pixels sit at multiples of the factor; the last row and column repeat the edge pixels.',
  python: 's = cv2.resize(img, None, fx=m, fy=m, interpolation=cv2.INTER_LINEAR)  # OpenCV aligns pixel centres, so values differ slightly from this site',
  theoryId: 'unit2/magnification',
};

const factor = (p: Record<string, number | string | boolean>) => Math.max(1, Math.round(Number(p.factor)));

export const run: RunFn = (input, width, height, params) => {
  const f = factor(params);
  return { image: bilinear(input, width, height, f), width: width * f, height: height * f, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, h, x, y, params) => {
  const f = factor(params);
  const sx = x / f, sy = y / f;
  const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
  const a = sx - x0, b = sy - y0;
  const f00 = input[y0 * w + x0], f10 = input[y0 * w + x1], f01 = input[y1 * w + x0], f11 = input[y1 * w + x1];
  const raw = (1 - a) * (1 - b) * f00 + a * (1 - b) * f10 + (1 - a) * b * f01 + a * b * f11;
  return {
    x, y, input: f00, neighbourhood: [[f00, f10], [f01, f11]],
    steps: [
      `Output pixel (${x}, ${y}) maps to input position (${fmt(sx)}, ${fmt(sy)}) with m = ${f}`,
      `Nearest pixels: f₀₀ = ${f00} at (${x0}, ${y0}), f₁₀ = ${f10} at (${x1}, ${y0}), f₀₁ = ${f01} at (${x0}, ${y1}), f₁₁ = ${f11} at (${x1}, ${y1})`,
      `a = ${fmt(a)}, b = ${fmt(b)}`,
      `g = (1−a)(1−b)f₀₀ + a(1−b)f₁₀ + (1−a)b f₀₁ + ab f₁₁ = ${fmt(raw)}`,
    ],
    raw,
  };
};
