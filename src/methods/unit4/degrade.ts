import { filterFrequency } from '../../core/fft';
import { blurTransfer } from '../../core/freqfilters';
import { addField, gaussianField, rng } from '../../core/noise';
import { peakOf, seedParam } from '../shared';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'degrade',
  name: 'Blur and noise (degradation model)',
  summary: 'Blurs the image with a Gaussian, then adds Gaussian noise: g = h ⋆ f + η.',
  unit: 4,
  family: 'noise',
  input: 'gray',
  operation: 'frequency',
  params: [
    { key: 'blur', label: 'Blur (σ in pixels)', explain: 'Standard deviation of the Gaussian blur. 0 means no blur.', kind: 'number', min: 0, max: 6, step: 0.1, default: 2 },
    { key: 'noise', label: 'Noise (standard deviation)', explain: 'Standard deviation of the Gaussian noise added after the blur.', kind: 'number', min: 0, max: 40, step: 0.5, default: 5 },
    seedParam,
  ],
  formula: 'G(u,v) = H(u,v)\\,F(u,v) + N(u,v), \\qquad H(u,v) = e^{-2\\pi^2 \\sigma^2\\left[(u/P)^2 + (v/Q)^2\\right]}',
  symbols: ['F: DFT of the clean image; G: DFT of the degraded image', 'H: transfer function of the blur (a Gaussian of standard deviation σ pixels)', 'N: DFT of the noise', 'P, Q: size of the padded spectrum'],
  effects: {
    noise: 'Adds Gaussian noise after the blur, so restoration filters must deal with both.',
    detail: 'Fine detail is lost to the blur before the noise is added, and cannot be fully recovered.',
    edges: 'Edges are softened by the blur and roughened by the noise.',
  },
  whenToUse: 'Use it to make a degraded picture with a known blur, then try the inverse and Wiener filters on it in the noise playground.',
  sideEffects: 'The blur is done in the frequency domain on a zero-padded image, so the picture edges darken slightly.',
  python: 'H = np.exp(-2 * np.pi**2 * sigma**2 * ((U / P) ** 2 + (V / Q) ** 2))\nblurred = np.fft.ifft2(np.fft.fft2(padded) * H).real[:h, :w]\ng = np.clip(np.rint(blurred + rng.normal(0, noise_sd, img.shape)), 0, 255)',
  theoryId: 'unit4/degradation-restoration',
};

export const run: RunFn = (input, width, height, params, ctx) => {
  const sigma = Number(params.blur);
  const base = sigma > 0 ? filterFrequency(input, width, height, blurTransfer(sigma)).image : input;
  const field = gaussianField(input.length, 0, Number(params.noise), rng(Number(params.seed)));
  return { image: addField(base, field, peakOf(ctx)), width, height, display: 'clip', kind: 'gray' };
};
