import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyOrderFilter } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const minFilterMethod: MethodDefinition = {
  id: 'min-filter',
  name: 'Minimum filter (0th percentile)',
  unit: 2,
  family: 'spatial-smoothing',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'size',
      label: 'Window size',
      default: '3',
      options: [
        { value: '3', label: '3 × 3' },
        { value: '5', label: '5 × 5' },
      ],
      description: 'Neighbourhood window from which the darkest pixel is selected.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyOrderFilter(plane, width, height, size, context.borderMode, 'min'),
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
    latex: 'g(x, y) = \\min_{(s, t) \\in S_{xy}} \\{ f(s, t) \\}',
    symbols: [
      { symbol: 'S_{xy}', meaning: 'Neighbourhood window around (x, y)' },
    ],
  },
  effects: {
    summary: 'Removes isolated bright (salt) specks while expanding dark regions and shrinking bright ones.',
    noise: 'Eliminates salt noise; enlarges dark pepper noise dots into dark squares.',
    detail: 'Erases thin bright lines and small bright highlights.',
    edges: 'Shifts bright/dark boundaries inward toward the bright side (grayscale erosion).',
  },
  whenToUse: 'Removing bright salt-only impulse noise or finding darkest local pixels.',
  sideEffects: 'Darkens the overall image and turns single dark pixels into m × m dark blocks.',
  pythonEquivalent: `from scipy.ndimage import minimum_filter
out = minimum_filter(img, size=k)`,
  theoryId: 'unit2-order-filters',
};
