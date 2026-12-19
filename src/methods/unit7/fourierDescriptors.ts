import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  boundaryToChainCode,
  computeShapeNumber,
  reconstructFourierDescriptors,
  traceLargestBoundary,
} from '../../core/unit7/representation.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from '../unit5/helpers.ts';
import type { MethodDefinition } from '../types.ts';

export const fourierDescriptorsMethod: MethodDefinition = {
  id: 'u7-fourier-descriptors',
  name: 'Chain code, shape number & Fourier descriptors',
  unit: 7,
  family: 'representation-description',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'number',
      key: 'harmonics',
      label: 'Kept Fourier harmonics',
      default: 12,
      min: 2,
      max: 80,
      step: 1,
      description: 'Number of lowest-frequency complex descriptors used to reconstruct the boundary contour.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const harmonics = Number(params.harmonics ?? 12);
    let meta: Record<string, string | number> = {};

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      const boundary = traceLargestBoundary(binary, width, height);
      const code8 = boundaryToChainCode(boundary, 8);
      const shapeNo = computeShapeNumber(code8.slice(0, 24), 8);
      const recon = reconstructFourierDescriptors(boundary, harmonics);

      const out = new Float64Array(width * height);
      for (let i = 0; i < out.length; i++) out[i] = binary[i] === 1 ? 60 : 0;
      for (const pt of recon) {
        const rx = Math.max(0, Math.min(width - 1, Math.round(pt.x)));
        const ry = Math.max(0, Math.min(height - 1, Math.round(pt.y)));
        out[ry * width + rx] = 255;
      }

      meta = {
        Binarization: modeLabel,
        'Boundary length': `${boundary.length} px`,
        'Chain code (first 16)': code8.slice(0, 16).join(''),
        'Shape no. (sample)': shapeNo.slice(0, 12).join(''),
      };
      return out;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: meta,
    };
  },
  formula: {
    latex: 's(k) = x(k) + j y(k), \\quad a(u) = \\frac{1}{K} \\sum_{k=0}^{K-1} s(k)\\, e^{-j2\\pi u k / K}',
    symbols: [
      { symbol: 's(k)', meaning: 'Complex sequence of ordered boundary coordinates' },
      { symbol: 'a(u)', meaning: 'Complex Fourier descriptor at harmonic u' },
    ],
  },
  effects: {
    summary: 'Traces the largest object boundary, outputs its Freeman chain code / shape number, and plots the Fourier reconstruction.',
    noise: 'Low harmonic counts smooth noisy jagged outlines into clean curves.',
    detail: 'Higher harmonic counts restore sharp corners accurately.',
    edges: 'Reconstructs closed continuous curves overlaid on the dimmed binary mask.',
  },
  whenToUse: 'Describing closed 2-D object outlines compactly with translation/scale/rotation-friendly features.',
  sideEffects: 'Only traces the first largest outer foreground component.',
  pythonEquivalent: `z = boundary_x + 1j * boundary_y
fd = np.fft.fft(z) / len(z)`,
  theoryId: 'unit7-representation',
};
