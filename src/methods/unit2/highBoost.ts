import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyUnsharpOrHighBoost } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const highBoostMethod: MethodDefinition = {
  id: 'high-boost',
  name: 'High-boost filtering',
  unit: 2,
  family: 'spatial-sharpening',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'number',
      key: 'A',
      label: 'Boost factor A',
      min: 1.0,
      max: 3.0,
      step: 0.1,
      default: 1.5,
      description: 'When A = 1, reduces to pure high-pass; A > 1 keeps the original image plus high-pass.',
    },
    {
      kind: 'number',
      key: 'sigma',
      label: 'Low-pass sigma',
      min: 0.5,
      max: 2.5,
      step: 0.1,
      default: 1.0,
      description: 'Gaussian spread of the subtracted low-pass component.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const a = Number(params.A ?? 1.5);
    const sigma = Number(params.sigma ?? 1.0);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyUnsharpOrHighBoost(plane, width, height, sigma, a, 'high-boost', context.borderMode),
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
    latex: 'g = A \\cdot f - \\bar{f} = (A - 1) \\cdot f + (f - \\bar{f})',
    symbols: [
      { symbol: 'A', meaning: 'Amplification factor (>= 1)' },
      { symbol: '\\bar{f}', meaning: 'Low-pass smoothed image' },
    ],
  },
  effects: {
    summary: 'Controls both original brightness retention (A - 1) and high-frequency edge boost.',
    noise: 'Amplifies noise less harshly than pure high-pass when A > 1.',
    detail: 'Boosts fine detail while retaining low-frequency structure.',
    edges: 'Sharpens edges while increasing overall image gain for larger A.',
  },
  whenToUse: 'When pure high-pass removes too much background luminance and unsharp masking needs extra contrast.',
  sideEffects: 'Because g = (A - 1)f + mask scales mean brightness by A - 1, large A clips bright pixels.',
  pythonEquivalent: `blurred = cv2.GaussianBlur(img.astype(np.float64), (5, 5), sigma)
out = np.clip(A * img - blurred, 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-spatial-sharpening',
};
