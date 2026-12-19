import { runLengthEncodeDecode } from '../../core/unit4/compression.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const runLengthCodingMethod: MethodDefinition = {
  id: 'run-length-coding',
  name: 'Run-length encoding (RLE)',
  unit: 4,
  family: 'compression',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'number',
      key: 'quantizeStep',
      label: 'Quantization step Δ',
      default: 1,
      min: 1,
      max: 64,
      step: 1,
      description: '1 gives lossless (count, value) RLE; larger Δ merges tiny variations into longer flat runs.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const step = Math.max(1, Math.round(Number(params.quantizeStep ?? 1)));
    let meta: Record<string, string | number> = {};

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const rle = runLengthEncodeDecode(plane, step);
      const redundancy = 1 - 1 / rle.compressionRatio;
      meta = {
        'Run count': rle.runs.length,
        'Original bytes': rle.originalBytes,
        'Encoded bytes (2/run)': rle.encodedBytes,
        'Compression ratio CR': `${rle.compressionRatio.toFixed(2)} : 1`,
        'Relative redundancy': `${(redundancy * 100).toFixed(1)}%`,
      };
      const out = new Float64Array(rle.decoded.length);
      for (let i = 0; i < rle.decoded.length; i++) out[i] = rle.decoded[i]!;
      return out;
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: meta,
    };
  },
  formula: {
    latex: 'CR = \\frac{M \\cdot N}{2 \\cdot K_{\\text{runs}}}, \\quad R_D = 1 - \\frac{1}{CR}',
    symbols: [
      { symbol: 'M \\cdot N', meaning: 'Original 8-bit grayscale byte count' },
      { symbol: 'K_{\\text{runs}}', meaning: 'Number of (run length, gray value) byte pairs along scanlines' },
    ],
  },
  effects: {
    summary: 'Encodes consecutive identical pixels along each scanline as (count, value) pairs and reconstructs the decoded image.',
    noise: 'Even mild random noise breaks runs down to length 1, causing CR < 1 (file expansion)!',
    detail: 'Lossless when Δ = 1; flat regions stay untouched while quantization Δ > 1 posterizes smooth gradients.',
    edges: 'Horizontal runs end cleanly at vertical edges.',
  },
  whenToUse: 'Binary documents, synthetic cartoons, or quantized plates with long uniform scanline runs.',
  sideEffects: 'With Δ = 1 on noisy photographs, storing 2 bytes per pixel doubles the size (CR ≈ 0.5 : 1).',
  pythonEquivalent: `# Scanline (count, value) RLE with max run = 255
runs = []
# group contiguous equal pixel values along flattened scanlines`,
  theoryId: 'unit4-compression',
};
