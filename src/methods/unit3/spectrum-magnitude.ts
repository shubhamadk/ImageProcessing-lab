import { spectrumOf } from '../../core/fft';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'spectrum-magnitude',
  name: 'Magnitude spectrum',
  summary: 'Shows how much of each spatial frequency the image contains, on a log scale.',
  unit: 3,
  family: 'spectrum',
  input: 'gray',
  operation: 'frequency',
  params: [],
  formula: 'F(u,v) = \\sum_{x=0}^{M-1}\\sum_{y=0}^{N-1} f(x,y)\\, e^{-j 2\\pi (ux/M + vy/N)}, \\qquad \\text{shown: } \\log\\!\\big(1 + |F(u,v)|\\big)',
  symbols: ['f(x, y): the image, padded with zeros to M × N (powers of two)', 'F(u, v): its 2-D DFT; (u, v) is a spatial frequency', '|F|: magnitude; the log keeps the huge centre value from hiding the rest'],
  effects: {
    noise: 'Random noise raises the whole spectrum evenly, most visibly at high frequencies far from the centre.',
    detail: 'Fine detail lives far from the centre; smooth areas live near it.',
    edges: 'A straight edge appears as a bright line through the centre, at right angles to the edge.',
  },
  whenToUse: 'Use it to see which frequencies an image holds, to spot periodic noise as bright spikes, and to choose a filter cutoff.',
  sideEffects: 'The picture is padded with zeros to powers of two, so its size changes. The zero frequency (the average) is moved to the centre, and the brightness is the log of the magnitude, not the magnitude.',
  python: 'F = np.fft.fftshift(np.fft.fft2(img))\nmag = np.log1p(np.abs(F))',
  theoryId: 'unit3/fourier-spectrum',
};

export const run: RunFn = (input, width, height) => {
  const s = spectrumOf(input, width, height);
  return {
    image: s.logMagnitude, width: s.W, height: s.H, display: 'minmax', kind: 'gray',
    extras: { note: `Zero-padded to ${s.W} × ${s.H}. The zero frequency is at the centre, and brightness is log(1 + |F|).` },
  };
};
