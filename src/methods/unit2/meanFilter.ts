import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel, buildBoxKernel } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const meanFilterMethod: MethodDefinition = {
  id: 'mean-filter',
  name: 'Mean (box) filter',
  unit: 2,
  family: 'spatial-smoothing',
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
      description: 'Width and height of the averaging neighbourhood.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const kernel = buildBoxKernel(size);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applySpatialKernel(plane, width, height, kernel, context.borderMode, 'correlation'),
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
  kernel: {
    label: 'Equal-weight averaging mask',
    operation: 'correlation',
    values: (params) => buildBoxKernel(Number(params.size ?? 3)),
  },
  formula: {
    latex: 'g(x, y) = \\frac{1}{m^2} \\sum_{s=-a}^{a} \\sum_{t=-a}^{a} f(x + s, y + t)',
    symbols: [
      { symbol: 'm', meaning: 'Kernel width (2a + 1)' },
      { symbol: 'f', meaning: 'Input image' },
      { symbol: 'g', meaning: 'Smoothed output image' },
    ],
  },
  effects: {
    summary: 'Reduces Gaussian noise uniformly while blurring fine detail and edges.',
    noise: 'Reduces zero-mean random noise variance by roughly 1 / m^2; smears impulse spikes.',
    detail: 'Blurs fine textures and thin lines increasingly as kernel size grows.',
    edges: 'Softens and widens step edges; introduces mild box-shaped ringing.',
  },
  whenToUse: 'Quick linear smoothing of mild additive Gaussian or uniform noise when speed matters.',
  sideEffects: 'Severe edge blurring and poor rejection of salt-and-pepper outliers.',
  pythonEquivalent: `kernel = np.ones((k, k), dtype=np.float64) / (k * k)
out = cv2.filter2D(img, -1, kernel, borderType=cv2.BORDER_REFLECT_101)`,
  theoryId: 'unit2-spatial-smoothing',
};
