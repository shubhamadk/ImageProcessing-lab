import { filterFrequency } from '../../core/fft';
import { laplacianTransfer } from '../../core/freqfilters';
import type { MethodMeta, RunFn } from '../types';

export const meta: MethodMeta = {
  id: 'freq-laplacian',
  name: 'Laplacian (frequency domain)',
  summary: 'The Laplacian as a filter that grows with the square of frequency; sharpens like the spatial Laplacian.',
  unit: 3,
  family: 'frequency-filters',
  input: 'gray',
  operation: 'frequency',
  params: [
    {
      key: 'output', label: 'Show', kind: 'select', default: 'sharpened',
      explain: 'Sharpened shows f − ∇²f. Laplacian shows the filter response, which is signed (zero is mid gray).',
      options: [{ value: 'sharpened', label: 'Sharpened image' }, { value: 'laplacian', label: 'Laplacian response' }],
    },
  ],
  formula: 'H(u,v) = -4\\pi^2\\left[\\left(\\frac{u}{P}\\right)^2 + \\left(\\frac{v}{Q}\\right)^2\\right], \\qquad g = f - \\nabla^2 f',
  symbols: ['(u, v): frequency offsets from the centre of the P × Q padded spectrum', 'H: the frequency response of the Laplacian for pixels one unit apart', '∇²f: inverse DFT of H · F', 'g: sharpened image'],
  effects: {
    noise: 'Strongly amplifies noise, because H grows with the square of the frequency.',
    detail: 'Fine detail is emphasised more the finer it is.',
    edges: 'Edges are crisper, with halos on both sides.',
  },
  whenToUse: 'Use it to see that the spatial Laplacian and a frequency-domain filter are the same operation, and to sharpen with a smooth, exact derivative.',
  sideEffects: 'The kernel of the spatial Laplacian is a coarse sampling of this response, so results differ slightly. Noise grows quickly.',
  python: 'H = -4 * np.pi**2 * ((U / P) ** 2 + (V / Q) ** 2)   # U, V: signed frequency grids\nlap = np.fft.ifft2(np.fft.fft2(padded) * H).real[:h, :w]\nsharp = img - lap',
  theoryId: 'unit3/frequency-laplacian',
};

export const run: RunFn = (input, width, height, params) => {
  const { image: lap, P, Q } = filterFrequency(input, width, height, laplacianTransfer);
  const note = `Zero-padded to ${P} × ${Q} to avoid wraparound.`;
  if (params.output === 'laplacian') return { image: lap, width, height, display: 'signed-gray', kind: 'gray', extras: { note: note + ' The response is signed, so zero is drawn as mid gray.' } };
  const out = new Float32Array(input.length);
  for (let i = 0; i < out.length; i++) out[i] = input[i] - lap[i];
  return { image: out, width, height, display: 'clip', kind: 'gray', extras: { note } };
};
