import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyOrderFilter } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const maxFilterMethod: MethodDefinition = {
  id: 'max-filter',
  name: 'Maximum filter (100th percentile)',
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
      description: 'Neighbourhood window from which the brightest pixel is selected.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyOrderFilter(plane, width, height, size, context.borderMode, 'max'),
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
    latex: 'g(x, y) = \\max_{(s, t) \\in S_{xy}} \\{ f(s, t) \\}',
    symbols: [
      { symbol: 'S_{xy}', meaning: 'Neighbourhood window around (x, y)' },
    ],
  },
  effects: {
    summary: 'Removes isolated dark (pepper) specks while expanding bright regions and shrinking dark ones.',
    noise: 'Eliminates pepper noise; enlarges bright salt noise dots into bright squares.',
    detail: 'Fills in small dark pores and thin dark strokes.',
    edges: 'Shifts bright/dark boundaries outward into the dark side (grayscale dilation).',
  },
  whenToUse: 'Removing dark pepper-only impulse noise or finding brightest local features.',
  sideEffects: 'Brightens the overall image and turns single bright pixels into m × m bright blocks.',
  pythonEquivalent: `from scipy.ndimage import maximum_filter
out = maximum_filter(img, size=k)`,
  theoryId: 'unit2-order-filters',
};
