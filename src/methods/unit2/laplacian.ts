import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyLaplacian, getLaplacianKernel } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const laplacianMethod: MethodDefinition = {
  id: 'laplacian',
  name: 'Laplacian filter',
  unit: 2,
  family: 'spatial-sharpening',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'variant',
      label: 'Neighbourhood mask',
      default: '4-neighbor',
      options: [
        { value: '4-neighbor', label: '4-neighbour ([0,1,0; 1,-4,1; 0,1,0])' },
        { value: '8-neighbor', label: '8-neighbour ([1,1,1; 1,-8,1; 1,1,1])' },
      ],
      description: 'Isotropic 4-neighbour or diagonal-inclusive 8-neighbour discrete Laplacian.',
    },
    {
      kind: 'select',
      key: 'mode',
      label: 'Output mode',
      default: 'sharpen',
      options: [
        { value: 'sharpen', label: 'Sharpened image (f - Laplacian)' },
        { value: 'response-abs', label: 'Absolute Laplacian |L| scaled to 0–255' },
        { value: 'response-shift', label: 'Signed Laplacian shifted to 128 + 0.5*L' },
      ],
      description: 'Display raw second-derivative response or subtract it from the original to sharpen.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const variant = params.variant === '8-neighbor' ? '8-neighbor' : '4-neighbor';
    const mode =
      params.mode === 'response-abs' || params.mode === 'response-shift' ? params.mode : 'sharpen';
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyLaplacian(plane, width, height, variant, mode, context.borderMode),
    );
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling:
        mode === 'response-abs' ? 'abs-scale' : mode === 'response-shift' ? 'shift-scale' : 'clip',
    };
  },
  kernel: {
    label: 'Discrete Laplacian mask',
    operation: 'correlation',
    values: (params) =>
      getLaplacianKernel(params.variant === '8-neighbor' ? '8-neighbor' : '4-neighbor'),
  },
  formula: {
    latex: 'g(x, y) = f(x, y) - \\nabla^2 f(x, y), \\quad \\nabla^2 f = \\frac{\\partial^2 f}{\\partial x^2} + \\frac{\\partial^2 f}{\\partial y^2}',
    symbols: [
      { symbol: '\\nabla^2 f', meaning: 'Second-derivative sum (negative centre coefficient => subtract)' },
      { symbol: 'g(x, y)', meaning: 'Sharpened output image' },
    ],
  },
  effects: {
    summary: 'Sharpens fine details and edges isotropically; strongly amplifies isolated noise.',
    noise: 'Strongly amplifies high-frequency noise and single-pixel spikes.',
    detail: 'Emphasizes fine textures and point discontinuities.',
    edges: 'Produces double-edge zero crossings in response mode; crisper transitions in sharpen mode.',
  },
  whenToUse: 'Isotropic edge sharpening on clean images or highlighting rapid intensity changes.',
  sideEffects: 'Very sensitive to noise; raw response contains negative values that require scaling or shifting for display.',
  pythonEquivalent: `lap = cv2.filter2D(img.astype(np.float64), -1, kernel, borderType=cv2.BORDER_REFLECT_101)
sharpened = np.clip(img - lap, 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-spatial-sharpening',
};
