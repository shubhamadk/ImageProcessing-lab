import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel, buildGaussianKernel } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const gaussianFilterMethod: MethodDefinition = {
  id: 'gaussian-filter',
  name: 'Gaussian smoothing filter',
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
      default: '5',
      options: [
        { value: '3', label: '3 × 3' },
        { value: '5', label: '5 × 5' },
        { value: '7', label: '7 × 7' },
      ],
      description: 'Spatial support of the sampled Gaussian mask.',
    },
    {
      kind: 'number',
      key: 'sigma',
      label: 'Standard deviation (sigma)',
      min: 0.4,
      max: 3.0,
      step: 0.1,
      default: 1.0,
      description: 'Controls bell width; larger sigma gives stronger blur.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 5);
    const sigma = Number(params.sigma ?? 1.0);
    const kernel = buildGaussianKernel(size, sigma);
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
    label: 'Normalized 2-D Gaussian kernel',
    operation: 'correlation',
    values: (params) => buildGaussianKernel(Number(params.size ?? 5), Number(params.sigma ?? 1.0)),
  },
  formula: {
    latex: 'w(s, t) = \\frac{1}{Z} \\exp\\!\\left(-\\frac{s^2 + t^2}{2\\sigma^2}\\right)',
    symbols: [
      { symbol: '\\sigma', meaning: 'Gaussian spread parameter' },
      { symbol: 'Z', meaning: 'Sum of discrete kernel weights so the filter preserves average brightness' },
    ],
  },
  effects: {
    summary: 'Isotropic low-pass smoothing that reduces Gaussian noise without box ringing.',
    noise: 'Smooths additive Gaussian and uniform noise smoothly.',
    detail: 'Attenuates high-frequency textures proportionally to sigma.',
    edges: 'Blurs edges smoothly and evenly in all orientations.',
  },
  whenToUse: 'Standard linear pre-smoothing for noise reduction, scale-space analysis, and Canny/LoG edge detection.',
  sideEffects: 'Cannot remove salt-and-pepper spikes cleanly; blurs true edges.',
  pythonEquivalent: `out = cv2.GaussianBlur(img, (size, size), sigmaX=sigma, borderType=cv2.BORDER_REFLECT_101)`,
  theoryId: 'unit2-spatial-smoothing',
};
