import { analyzeHuffmanCoding } from '../../core/unit4/compression.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const huffmanCodingMethod: MethodDefinition = {
  id: 'huffman-coding',
  name: 'Huffman coding (entropy & code length)',
  unit: 4,
  family: 'compression',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'number',
      key: 'quantizeStep',
      label: 'Quantization step Δ (optional lossy pre-step)',
      default: 1,
      min: 1,
      max: 64,
      step: 1,
      description: '1 keeps lossless 8-bit symbols; larger Δ reduces distinct symbols before building the Huffman tree.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const step = Math.max(1, Math.round(Number(params.quantizeStep ?? 1)));
    let meta: Record<string, string | number> = {};

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const work = new Float64Array(plane.length);
      for (let i = 0; i < plane.length; i++) {
        const v = Math.round(plane[i] ?? 0);
        work[i] = step > 1 ? Math.floor(v / step) * step : v;
      }
      const summary = analyzeHuffmanCoding(work);
      meta = {
        'Entropy H (bits/px)': summary.entropy.toFixed(3),
        'Avg length L_avg (bits/px)': summary.averageLength.toFixed(3),
        'Compression ratio CR': `${summary.compressionRatio.toFixed(2)} : 1`,
        'Data redundancy R_D': `${(summary.redundancy * 100).toFixed(1)}%`,
        'Distinct symbols': summary.codes.size,
      };
      return summary.codeLengthMap;
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'min-max',
      metadata: meta,
    };
  },
  formula: {
    latex: 'H = -\\sum_{k=0}^{L-1} p(r_k) \\log_2 p(r_k), \\quad L_{\\text{avg}} = \\sum_{k=0}^{L-1} l(r_k) p(r_k), \\quad CR = \\frac{8}{L_{\\text{avg}}}',
    symbols: [
      { symbol: 'p(r_k)', meaning: 'Probability of intensity symbol r_k' },
      { symbol: 'l(r_k)', meaning: 'Huffman codeword bit length for r_k' },
      { symbol: 'H, L_{\\text{avg}}', meaning: 'Shannon entropy lower bound and achieved average bits/pixel' },
    ],
  },
  effects: {
    summary: 'Builds an optimal instantaneous prefix-free binary tree and visualizes bit-length per pixel (darker = shorter common code).',
    noise: 'Random sensor noise flattens the histogram toward uniform, raising entropy toward 8 bpp and lowering CR.',
    detail: 'When Δ = 1, Huffman coding is 100% lossless regardless of spatial complexity.',
    edges: 'Displays pixel-level codeword length; uniform backgrounds appear dark, rare intensities appear bright.',
  },
  whenToUse: 'Lossless variable-length coding when symbol probabilities are skewed (e.g. documents, flat skies, quantized coefficients).',
  sideEffects: 'Visualized map shows codeword lengths rather than reconstructed pixels; real bitstream is lossless for Δ = 1.',
  pythonEquivalent: `# Compute Shannon entropy & optimal Huffman average bit length
hist = np.bincount(img.ravel(), minlength=256)
p = hist[hist > 0] / img.size
H = -np.sum(p * np.log2(p))`,
  theoryId: 'unit4-compression',
};
