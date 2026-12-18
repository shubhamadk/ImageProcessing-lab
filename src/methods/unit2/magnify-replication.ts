import { replicate } from '../../core/resample';
import type { MethodMeta, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'magnify-replication',
  name: 'Magnify by replication',
  summary: 'Enlarges by copying each pixel into a block; sharp but blocky.',
  unit: 2,
  family: 'magnification',
  input: 'gray',
  operation: 'point',
  params: [{ key: 'factor', label: 'Factor', explain: 'How many times larger the image becomes in each direction.', kind: 'int', min: 2, max: 4, step: 1, default: 2 }],
  formula: 'g(x, y) = f\\left(\\lfloor x / m \\rfloor,\\; \\lfloor y / m \\rfloor\\right)',
  symbols: ['m: magnification factor', '⌊ ⌋: round down', 'f: input; g: enlarged output'],
  effects: {
    noise: 'Noise is enlarged into visible blocks.',
    detail: 'No new detail is created; each original pixel becomes an m × m block.',
    edges: 'Edges stay sharp but turn into staircases.',
  },
  whenToUse: 'Use it when the original pixels must stay exactly as they are, for example to inspect values or enlarge pixel art.',
  sideEffects: 'The blocky look gets worse as the factor grows.',
  python: 's = np.kron(img, np.ones((m, m), dtype=img.dtype))',
  theoryId: 'unit2/magnification',
};

const factor = (p: Record<string, number | string | boolean>) => Math.max(1, Math.round(Number(p.factor)));

export const run: RunFn = (input, width, height, params) => {
  const f = factor(params);
  return { image: replicate(input, width, height, f), width: width * f, height: height * f, display: 'clip', kind: 'gray' };
};

export const trace: TraceFn = (input, w, _h, x, y, params) => {
  const f = factor(params);
  const sx = Math.floor(x / f), sy = Math.floor(y / f);
  const v = input[sy * w + sx];
  return {
    x, y, input: v, steps: [`Output pixel (${x}, ${y}) with factor m = ${f}`, `Source pixel: (⌊${x}/${f}⌋, ⌊${y}/${f}⌋) = (${sx}, ${sy}), value ${v}`, `The output copies that value: ${v}`],
    raw: v,
  };
};
