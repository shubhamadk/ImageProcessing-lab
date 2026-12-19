import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRestorationFilter } from '../../core/unit4/restoration.ts';
import type { MethodDefinition } from '../types.ts';

export const alphaTrimmedMeanMethod: MethodDefinition = {
  id: 'alpha-trimmed-mean',
  name: 'Alpha-trimmed mean filter',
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
    {
      kind: 'number',
      key: 'trimD',
      label: 'Trimmed pixels d (even)',
      default: 4,
      min: 0,
      max: 16,
      step: 2,
      description: 'Total extreme pixels dropped (d/2 lowest and d/2 highest) before averaging.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const trimD = Number(params.trimD ?? 4);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyRestorationFilter(plane, width, height, size, context.borderMode, 'alpha-trimmed', trimD),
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
    latex: '\\hat{f}(x, y) = \\frac{1}{mn - d} \\sum_{(s,t) \\in S_{xy}} g_r(s, t)',
    symbols: [
      { symbol: 'd', meaning: 'Even integer count of lowest and highest values removed' },
      { symbol: 'g_r', meaning: 'Remaining mn - d middle order-statistic intensities' },
    ],
  },
  effects: {
    summary: 'Bridges arithmetic mean (d = 0) and median (d = mn - 1) to handle mixed impulse and Gaussian noise.',
    noise: 'Discards d/2 salt and d/2 pepper outliers, then averages remaining values to reduce Gaussian variance.',
    detail: 'Preserves edges better than pure mean filters while smoothing flatter than a pure median.',
    edges: 'Retains clean step edges when d covers outlier counts without stripping edge transitions.',
  },
  whenToUse: 'Mixed corruption where both salt-and-pepper spikes and additive Gaussian/uniform noise appear together.',
  sideEffects: 'Higher sorting cost per pixel; if d approaches mn - 1 on a 3×3 window, behaves identically to a median filter.',
  pythonEquivalent: `win = np.sort(patch.ravel())[d // 2 : len(patch.ravel()) - d // 2]
out = np.mean(win)`,
  theoryId: 'unit4-restoration',
};
