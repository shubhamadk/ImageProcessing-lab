import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRestorationFilter } from '../../core/unit4/restoration.ts';
import type { MethodDefinition } from '../types.ts';

export const midpointFilterMethod: MethodDefinition = {
  id: 'midpoint-filter',
  name: 'Midpoint filter',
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
      applyRestorationFilter(plane, width, height, size, context.borderMode, 'midpoint'),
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
    latex: '\\hat{f}(x, y) = \\frac{1}{2} \\left[ \\max_{(s,t) \\in S_{xy}} g(s, t) + \\min_{(s,t) \\in S_{xy}} g(s, t) \\right]',
    symbols: [
      { symbol: '\\max, \\min', meaning: 'Extremum order statistics inside neighbourhood S_xy' },
    ],
  },
  effects: {
    summary: 'Combines rank statistics and averaging to suppress randomly distributed short-tailed noise.',
    noise: 'Works best on uniform and Gaussian noise; worst on salt-and-pepper outliers because extremes dominate.',
    detail: 'Broadens thin bright or dark features slightly.',
    edges: 'Blurs edges into a gentle mid-tone ramp across half the kernel width.',
  },
  whenToUse: 'Suppressing uniform quantization or light Gaussian noise in flat regions.',
  sideEffects: 'Single bright/dark impulse spikes pull the average strongly toward 127.5 across the whole window.',
  pythonEquivalent: `max_f = cv2.dilate(img, np.ones((k, k)))
min_f = cv2.erode(img, np.ones((k, k)))
out = 0.5 * (max_f + min_f)`,
  theoryId: 'unit4-restoration',
};
