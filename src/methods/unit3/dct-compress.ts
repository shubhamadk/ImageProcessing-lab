import { compressImage } from '../../core/transforms';
import { mse, psnr } from '../../core/stats';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'dct-compress',
  name: 'DCT compression',
  summary: 'Keeps only the largest DCT coefficients; smooth images survive with very few.',
  unit: 3,
  family: 'transforms',
  input: 'gray',
  operation: 'frequency',
  params: [
    { key: 'percent', label: 'Coefficients kept (%)', explain: 'The largest coefficients by magnitude are kept; all the others are set to zero. Fewer kept coefficients means more compression and a rougher picture.', kind: 'number', min: 0.1, max: 100, step: 0.1, default: 5 },
  ],
  formula: 'X(u,v) = \\alpha(u)\\alpha(v)\\sum_{x,y} f(x,y)\\cos\\frac{(2x+1)u\\pi}{2M}\\cos\\frac{(2y+1)v\\pi}{2N}',
  symbols: ['f(x, y): the padded image, M × N', 'X(u, v): DCT coefficient for frequency (u, v)', 'α(0) = √(1/M), α(u) = √(2/M) otherwise (orthonormal scaling)', 'Compression: keep the largest coefficients, set the rest to 0, apply the inverse DCT'],
  effects: {
    noise: 'Noise spreads over many small coefficients, so thinning removes most of it and the picture looks smoother.',
    detail: 'Fine detail needs many coefficients, so it goes first. Smooth areas survive.',
    edges: 'Edges need many coefficients, so they blur and may ring.',
  },
  whenToUse: 'Use it to see why JPEG-style coding works: most of the picture is carried by few low-frequency coefficients.',
  sideEffects: 'Keeping the biggest few coefficients gives blur and ringing. Real JPEG works on 8 × 8 blocks; this works on the whole image.',
  python: 'from scipy.fft import dctn, idctn\nC = dctn(img.astype(float), norm="ortho")\nC[np.abs(C) < threshold] = 0\nrebuilt = idctn(C, norm="ortho")',
  theoryId: 'unit3/transform-coding',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, W, H, kept, total } = compressImage(input, width, height, 'dct', Number(params.percent));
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
