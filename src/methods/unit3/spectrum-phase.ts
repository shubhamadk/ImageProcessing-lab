import { spectrumOf } from '../../core/fft';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'spectrum-phase',
  name: 'Phase spectrum',
  summary: 'Shows the angle of each frequency component; it carries where things are in the image.',
  unit: 3,
  family: 'spectrum',
  input: 'gray',
  operation: 'frequency',
  params: [],
  formula: '\\phi(u,v) = \\arctan\\!\\left(\\frac{\\operatorname{Im} F(u,v)}{\\operatorname{Re} F(u,v)}\\right)',
  symbols: ['F(u, v): the 2-D DFT of the zero-padded image', 'φ: phase angle in radians, from −π to π', 'Re, Im: real and imaginary parts'],
  effects: {
    noise: 'Noise makes the phase look random, as it also looks without noise.',
    detail: 'Phase looks like noise to the eye, but it holds the positions of edges and shapes.',
    edges: 'Edge positions are encoded in the phase. Rebuilding an image from the phase alone keeps its outlines.',
  },
  whenToUse: 'Use it to see why phase matters: swap the phase of two images and the result follows the image that supplied it.',
  sideEffects: 'Phase is only meaningful where the magnitude is not nearly zero. Black is −π and white is +π, and the two are the same angle.',
  python: 'F = np.fft.fftshift(np.fft.fft2(img))\nphase = np.angle(F)',
  theoryId: 'unit3/fourier-spectrum',
};

export const run: RunFn = (input, width, height) => {
  const s = spectrumOf(input, width, height);
  return {
    image: s.phase, width: s.W, height: s.H, display: 'minmax', kind: 'gray',
    extras: { note: `Zero-padded to ${s.W} × ${s.H}. Black is −π, white is +π, and the zero frequency is at the centre.` },
  };
};
