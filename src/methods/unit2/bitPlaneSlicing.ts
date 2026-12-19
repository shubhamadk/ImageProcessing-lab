import { bitPlaneTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const bitPlaneSlicingMethod: MethodDefinition = {
  id: 'bit-plane-slicing',
  name: 'Bit-plane slicing',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'bit',
      label: 'Bit plane index',
      min: 0,
      max: 7,
      step: 1,
      default: 7,
      description: 'Bit 7 is the most significant bit (MSB); bit 0 is the least significant bit (LSB).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const bit = Number(params.bit ?? 7);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      bitPlaneTransform(plane, bit),
    );
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
    };
  },
  formula: {
    latex: 'b_k(x, y) = \\left(\\left\\lfloor \\frac{f(x, y)}{2^k} \\right\\rfloor \\bmod 2\\right) \\cdot (L - 1)',
    symbols: [
      { symbol: 'k', meaning: 'Bit index from 0 (LSB) to 7 (MSB)' },
      { symbol: 'b_k', meaning: 'Binary bit-plane image scaled to 0 or 255' },
    ],
  },
  effects: {
    summary: 'Isolates a single binary bit layer; high bits show structure, low bits resemble noise.',
    noise: 'LSB planes (0–2) are dominated by sensor noise and subtle dithering.',
    detail: 'MSB planes (5–7) capture coarse shapes; mid planes capture finer contours.',
    edges: 'Bit transitions create binary contours wherever intensity crosses powers of 2.',
  },
  whenToUse: 'Analyzing how many bits are needed for compression or inspecting LSB noise/watermarks.',
  sideEffects: 'Any single bit plane omits the remaining 7 bits of intensity information.',
  pythonEquivalent: `plane = ((img >> k) & 1) * 255`,
  theoryId: 'unit2-point-transforms',
};
