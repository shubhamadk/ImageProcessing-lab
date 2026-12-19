import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyOrderFilter } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const medianFilterMethod: MethodDefinition = {
  id: 'median-filter',
  name: 'Median filter',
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
        { value: '7', label: '7 × 7' },
      ],
      description: 'Neighbourhood window whose sorted middle value replaces the centre pixel.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyOrderFilter(plane, width, height, size, context.borderMode, 'median'),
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
    latex: 'g(x, y) = \\operatorname{median}_{(s, t) \\in S_{xy}} \\{ f(s, t) \\}',
    symbols: [
      { symbol: 'S_{xy}', meaning: 'm × m neighbourhood centred at (x, y)' },
      { symbol: 'g(x, y)', meaning: 'Middle value of the sorted neighbourhood intensities' },
    ],
  },
  effects: {
    summary: 'Eliminates salt-and-pepper spikes while keeping step edges sharp.',
    noise: 'Removes isolated impulse outliers completely without smearing them; less effective on Gaussian noise than mean.',
    detail: 'Erases thin 1-pixel lines and isolated corners smaller than half the window.',
    edges: 'Preserves sharp step edges with minimal blurring.',
  },
  whenToUse: 'Impulse (salt-and-pepper) noise where linear averaging would smear bright and dark specks.',
  sideEffects: 'Non-linear; creates flat "posterized" patches and rounds sharp thin corners at large window sizes.',
  pythonEquivalent: `from scipy.ndimage import median_filter
out = median_filter(img, size=k, mode='reflect')`,
  theoryId: 'unit2-order-filters',
};
