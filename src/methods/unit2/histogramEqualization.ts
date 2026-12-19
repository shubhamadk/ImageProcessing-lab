import { histogramEqualization } from '../../core/unit2/histogram.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const histogramEqualizationMethod: MethodDefinition = {
  id: 'histogram-equalization',
  name: 'Histogram equalization',
  unit: 2,
  family: 'histogram-processing',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [],
  process: (input, width, height, channels, _params, context) => {
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      histogramEqualization(plane).raw,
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
    latex: 's_k = \\operatorname{round}\\!\\left((L - 1) \\sum_{j=0}^{k} \\frac{n_j}{MN}\\right)',
    symbols: [
      { symbol: 'n_j', meaning: 'Pixel count at gray level j' },
      { symbol: 'MN', meaning: 'Total number of pixels' },
      { symbol: 's_k', meaning: 'Equalized output level for input level k' },
    ],
  },
  effects: {
    summary: 'Spreads crowded intensities via the CDF to boost global contrast automatically.',
    noise: 'Amplifies noise inside large, uniform background regions with tall histogram spikes.',
    detail: 'Separates crowded midtones; sparse gray levels may merge together.',
    edges: 'Increases local step contrast across densely populated intensity bands.',
  },
  whenToUse: 'Low-contrast images with a narrow histogram where automatic global contrast improvement is desired.',
  sideEffects: 'May wash out images dominated by very dark backgrounds and can produce harsh quantization steps.',
  pythonEquivalent: `hist, _ = np.histogram(img.flatten(), 256, [0, 256])
cdf = np.cumsum(hist) / img.size
out = np.round(255 * cdf[img]).astype(np.uint8)`,
  theoryId: 'unit2-histogram-processing',
};
