import { igsEncodeDecode } from '../../core/unit4/compression.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const igsCodingMethod: MethodDefinition = {
  id: 'igs-coding',
  name: 'IGS coding (4-bit psychovisual)',
  unit: 4,
  family: 'compression',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'select',
      key: 'variant',
      label: 'IGS algorithm',
      default: 'floyd-steinberg',
      options: [
        { value: 'floyd-steinberg', label: 'Floyd–Steinberg error diffusion (2D)' },
        { value: 'carry-sum', label: 'Classic Gonzalez–Woods 4-bit carry sum (1D)' },
      ],
      description: '2-D error diffusion breaks false contouring cleanly; 1-D carry sum adds lower 4 bits along each scanline.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const variant = params.variant === 'carry-sum' ? 'carry-sum' : 'floyd-steinberg';
    let bpp = 4;
    let cr = 2;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const igs = igsEncodeDecode(plane, width, height, variant);
      bpp = igs.bitsPerPixel;
      cr = igs.compressionRatio;
      return igs.output;
    });

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Encoded bit depth': `${bpp} bits/pixel (16 gray levels)`,
        'Compression ratio CR': `${cr.toFixed(1)} : 1`,
        'Psychovisual gain': 'Breaks false contours by error diffusion',
      },
    };
  },
  formula: {
    latex: 'g_i = \\lfloor \\text{clip}(f_i + e_i) / 16 \\rfloor \\cdot 16, \\quad \\text{CR} = \\frac{8}{4} = 2.0',
    symbols: [
      { symbol: 'f_i', meaning: 'Input 8-bit intensity at pixel i' },
      { symbol: 'e_i', meaning: 'Diffused quantization residual from previous pixels' },
      { symbol: 'g_i', meaning: '4-bit quantized code (upper nibble, 16 levels)' },
    ],
  },
  effects: {
    summary: 'Halves bit depth from 8 bpp to 4 bpp while hiding false-contour bands via quantization error diffusion.',
    noise: 'Adds structured high-frequency dither texture that the human visual system integrates smoothly.',
    detail: 'Preserves tonal smoothness far better than naive 4-bit uniform quantization.',
    edges: 'Retains sharp edge placement with minimal contour stepping.',
  },
  whenToUse: 'Reducing psychovisual redundancy when dropping from 8-bit grayscale to 4-bit (16-level) storage.',
  sideEffects: 'Introduces fine high-frequency halftone grain visible when zoomed in without smoothing.',
  pythonEquivalent: `# Classic 1D IGS carry sum:
prev = 0
for i in range(len(flat)):
    s = flat[i] if flat[i] >= 240 else flat[i] + (prev & 0x0F)
    prev = s
    out[i] = (s >> 4) * 16`,
  theoryId: 'unit4-compression',
};
