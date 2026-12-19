import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyIntensityQuantization } from '../../core/unit1/fundamentals.ts';
import type { MethodDefinition } from '../types.ts';

export const quantizationMethod: MethodDefinition = {
  id: 'u1-quantization',
  name: 'Intensity quantization (false contouring)',
  unit: 1,
  family: 'fundamentals',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'bits',
      label: 'Bit depth k (bits/pixel)',
      default: 3,
      min: 1,
      max: 8,
      step: 1,
      description: 'Number of intensity bits; 2^k gray levels remain (≤ 4 reveals false contouring).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const bits = Number(params.bits ?? 3);
    let levels = 8;
    let stepSize = 32;
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) => {
      const q = applyIntensityQuantization(plane, bits);
      levels = q.levels;
      stepSize = q.stepSize;
      return q.output;
    });
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Gray levels (L = 2^k)': levels,
        'Bin width': stepSize.toFixed(1),
      },
    };
  },
  formula: {
    latex: 'L = 2^k, \\quad q(r) = \\operatorname{round}\\!\\left(\\frac{\\lfloor r / (256/L) \\rfloor}{L - 1} \\cdot 255\\right)',
    symbols: [
      { symbol: 'k', meaning: 'Bits per pixel (intensity resolution)' },
      { symbol: 'L', meaning: 'Total discrete gray levels' },
    ],
  },
  effects: {
    summary: 'Reduces intensity resolution from 8 bits (256 levels) down to 2^k levels, exposing false contouring bands.',
    noise: 'Quantizes tiny smooth variations into flat posterized plateaus.',
    detail: 'Collapses subtle shading gradients into hard contour ridges when k ≤ 4.',
    edges: 'Creates artificial step edges inside smooth skies and shadows.',
  },
  whenToUse: 'Demonstrating intensity resolution, storage size (M × N × k bits), and false contouring.',
  sideEffects: 'Irreversible posterization / banding artifacts at low bit depths.',
  pythonEquivalent: `L = 2 ** k
out = np.floor(img / (256 / L)) * (255 / (L - 1))`,
  theoryId: 'unit1-fundamentals',
};
