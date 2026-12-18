import { compressImage } from '../../core/transforms';
import { mse, psnr } from '../../core/stats';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'hadamard-compress',
  name: 'Hadamard compression',
  summary: 'Keeps only the largest Hadamard coefficients; fast, uses only additions and subtractions.',
  unit: 3,
  family: 'transforms',
  input: 'gray',
  operation: 'frequency',
  params: [
    { key: 'percent', label: 'Coefficients kept (%)', explain: 'The largest coefficients by magnitude are kept; all the others are set to zero. Fewer kept coefficients means more compression and a rougher picture.', kind: 'number', min: 0.1, max: 100, step: 0.1, default: 5 },
  ],
  formula: 'T = \\frac{1}{\\sqrt{N}}\\, H_N, \\qquad F = T\\, f\\, T',
  symbols: ['H_N: matrix of +1 and −1 entries (natural order)', 'f: the padded image; F: its Hadamard transform', 'The transform is its own inverse'],
  effects: {
    noise: 'Noise spreads over many small coefficients, so thinning removes most of it.',
    detail: 'Fine detail turns into blocky patterns of black and white bars.',
    edges: 'Edges are blocky and may be displaced.',
  },
  whenToUse: 'Use it to see a transform that needs no multiplications, and to compare its basis functions with the DCT.',
  sideEffects: 'Its basis functions are square waves, so the artefacts are blocky stripes. It compresses natural images less well than the DCT.',
  python: 'from scipy.linalg import hadamard\nT = hadamard(N) / np.sqrt(N)\nF = T @ img @ T   # inverse is the same: img = T @ F @ T',
  theoryId: 'unit3/transform-coding',
};

export const run: RunFn = (input, width, height, params) => {
  const { image, W, H, kept, total } = compressImage(input, width, height, 'hadamard', Number(params.percent));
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
