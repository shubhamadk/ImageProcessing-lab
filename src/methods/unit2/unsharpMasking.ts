import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyUnsharpOrHighBoost } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const unsharpMaskingMethod: MethodDefinition = {
  id: 'unsharp-masking',
  name: 'Unsharp masking',
  unit: 2,
  family: 'spatial-sharpening',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'number',
      key: 'sigma',
      label: 'Blur sigma',
      min: 0.5,
      max: 2.5,
      step: 0.1,
      default: 1.0,
      description: 'Gaussian spread used to create the low-pass blurred version.',
    },
    {
      kind: 'number',
      key: 'amount',
      label: 'Amount k',
      min: 0.2,
      max: 3.0,
      step: 0.1,
      default: 1.0,
      description: 'Weight of the added high-frequency detail mask (f - f_blur).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const sigma = Number(params.sigma ?? 1.0);
    const amount = Number(params.amount ?? 1.0);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyUnsharpOrHighBoost(plane, width, height, sigma, amount, 'unsharp', context.borderMode),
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
    latex: 'g_{\\text{mask}} = f - \\bar{f}, \\qquad g = f + k \\cdot g_{\\text{mask}}',
    symbols: [
      { symbol: '\\bar{f}', meaning: 'Gaussian-blurred copy of f' },
      { symbol: 'g_{\\text{mask}}', meaning: 'High-frequency detail mask' },
      { symbol: 'k', meaning: 'Sharpening weight (k = 1 for classic unsharp mask)' },
    ],
  },
  effects: {
    summary: 'Adds scaled detail mask back to original; crisper edges with natural overall tone.',
    noise: 'Amplifies noise moderately in proportion to k.',
    detail: 'Enhances fine local contrast at the scale set by sigma.',
    edges: 'Increases edge acutance without altering flat region brightness.',
  },
  whenToUse: 'Natural photographic sharpening and restoring slight lens blur.',
  sideEffects: 'Excessive k produces visible bright/dark edge halos and exaggerated grain.',
  pythonEquivalent: `blurred = cv2.GaussianBlur(img.astype(np.float64), (5, 5), sigma)
mask = img - blurred
out = np.clip(img + k * mask, 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-spatial-sharpening',
};
