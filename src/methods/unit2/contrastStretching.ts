import { contrastStretchingTransform, runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const contrastStretchingMethod: MethodDefinition = {
  id: 'contrast-stretching',
  name: 'Contrast stretching',
  unit: 2,
  family: 'intensity-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'r1',
      label: 'Lower input bound r1',
      min: 0,
      max: 240,
      step: 5,
      default: 80,
      description: 'Input intensity mapped to s1.',
    },
    {
      kind: 'number',
      key: 's1',
      label: 'Lower output bound s1',
      min: 0,
      max: 120,
      step: 5,
      default: 0,
      description: 'Target intensity for r1.',
    },
    {
      kind: 'number',
      key: 'r2',
      label: 'Upper input bound r2',
      min: 15,
      max: 255,
      step: 5,
      default: 160,
      description: 'Input intensity mapped to s2.',
    },
    {
      kind: 'number',
      key: 's2',
      label: 'Upper output bound s2',
      min: 130,
      max: 255,
      step: 5,
      default: 255,
      description: 'Target intensity for r2.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const r1 = Number(params.r1 ?? 80);
    const s1 = Number(params.s1 ?? 0);
    const r2 = Number(params.r2 ?? 160);
    const s2 = Number(params.s2 ?? 255);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      contrastStretchingTransform(plane, r1, s1, r2, s2),
    );
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
    };
  },
  formula: {
    latex: 's = \\frac{s_2 - s_1}{r_2 - r_1}(r - r_1) + s_1 \\quad \\text{for } r_1 \\le r \\le r_2',
    symbols: [
      { symbol: '(r_1, s_1), (r_2, s_2)', meaning: 'Piecewise-linear control points' },
      { symbol: 'r', meaning: 'Input intensity' },
      { symbol: 's', meaning: 'Output intensity' },
    ],
  },
  effects: {
    summary: 'Expands [r1, r2] linearly across [s1, s2], boosting midtone contrast and noise alike.',
    noise: 'Scales existing noise linearly by the slope (s2 - s1)/(r2 - r1).',
    detail: 'Separates closely spaced gray levels inside [r1, r2].',
    edges: 'Increases step height across edges inside the stretched interval.',
  },
  whenToUse: 'Low-contrast images whose intensities occupy a narrow sub-range.',
  sideEffects: 'Values below r1 and above r2 are compressed or clipped when s1=0, s2=255.',
  pythonEquivalent: `slope = (s2 - s1) / (r2 - r1)
# piecewise linear mapping across [0, r1), [r1, r2], (r2, 255]`,
  theoryId: 'unit2-point-transforms',
};
