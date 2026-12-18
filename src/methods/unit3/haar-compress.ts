import { compressImage } from '../../core/transforms';
import { mse, psnr } from '../../core/stats';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'haar-compress',
  name: 'Haar compression',
  summary: 'Keeps only the largest Haar coefficients; edges and flat areas survive well, textures blocky.',
  unit: 3,
  family: 'transforms',
  input: 'gray',
  operation: 'frequency',
  params: [
    { key: 'percent', label: 'Coefficients kept (%)', explain: 'The largest coefficients by magnitude are kept; all the others are set to zero. Fewer kept coefficients means more compression and a rougher picture.', kind: 'number', min: 0.1, max: 100, step: 0.1, default: 5 },
  ],
  formula: 'W f = \\text{repeated pairwise}\\;\\left(\\frac{a+b}{\\sqrt{2}},\\; \\frac{a-b}{\\sqrt{2}}\\right)',
  symbols: ['a, b: two neighbouring values', '(a + b) / √2: the average part; (a − b) / √2: the difference part', 'The transform repeats on the average parts until one value is left'],
  effects: {
    noise: 'Noise spreads over many small coefficients, so thinning removes most of it.',
    detail: 'Fine texture is lost and replaced by flat blocks.',
    edges: 'Sharp edges between flat areas are kept well, but diagonal edges turn blocky.',
  },
  whenToUse: 'Use it for the simplest wavelet-style transform, and to compare with the DCT on the same image.',
  sideEffects: 'Blocky artefacts appear at low percentages, because the Haar basis functions are steps.',
  python: '# pip install pywavelets\nimport pywt\ncoeffs = pywt.wavedec2(img.astype(float), "haar")\n# zero small coefficients, then pywt.waverec2(coeffs, "haar")',
  theoryId: 'unit3/transform-coding',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, W, H, kept, total } = compressImage(input, width, height, 'haar', Number(params.percent));
  const clipped = Float32Array.from(image, (v) => Math.min(255, Math.max(0, v)));
  const error = psnr(input, clipped);
  return {
    image, width, height, display: 'clip', kind: 'gray',
    extras: {
      note: `Padded to ${W} × ${H} (powers of two). Kept ${kept.toLocaleString('en')} of ${total.toLocaleString('en')} coefficients (${((100 * kept) / total).toFixed(1)}%). Compared with the input: MSE ${mse(input, clipped).toFixed(1)}, PSNR ${Number.isFinite(error) ? error.toFixed(2) + ' dB' : '∞'}.`,
      kept, total,
    },
  };
};
