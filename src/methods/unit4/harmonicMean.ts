import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRestorationFilter } from '../../core/unit4/restoration.ts';
import type { MethodDefinition } from '../types.ts';

export const harmonicMeanMethod: MethodDefinition = {
  id: 'harmonic-mean',
  name: 'Harmonic mean filter',
  unit: 4,
  family: 'noise-restoration',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'size',
      label: 'Kernel size',
      default: '3',
      options: [
        { value: '3', label: '3 × 3' },
        { value: '5', label: '5 × 5' },
        { value: '7', label: '7 × 7' },
      ],
      description: 'Neighbourhood dimensions m × n.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyRestorationFilter(plane, width, height, size, context.borderMode, 'harmonic-mean'),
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
    latex: '\\hat{f}(x, y) = \\frac{mn}{\\sum_{(s,t) \\in S_{xy}} \\frac{1}{g(s, t)}}',
    symbols: [
      { symbol: 'mn', meaning: 'Total pixels in window S_xy' },
      { symbol: 'g(s, t)', meaning: 'Noisy pixel intensities inside S_xy' },
    ],
  },
  effects: {
    summary: 'Eliminates bright salt noise and Gaussian noise, but turns windows touching 0 into black.',
    noise: 'Small 1/255 contribution barely affects denominator so salt spikes vanish; fails completely on pepper (0).',
    detail: 'Biases regions slightly darker because smaller values dominate the reciprocal sum.',
    edges: 'Blurs bright-to-dark transitions inward from dark sides.',
  },
  whenToUse: 'Salt-only impulse noise or Gaussian noise where bright outliers must be suppressed without losing dark structures.',
  sideEffects: 'Any pixel with value 0 inside S_xy forces the output to 0, amplifying black pepper dots.',
  pythonEquivalent: `inv = 1.0 / np.maximum(img, 1e-6)
out = (k * k) / cv2.blur(inv, (k, k))`,
  theoryId: 'unit4-restoration',
};
