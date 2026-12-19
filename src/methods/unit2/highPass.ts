import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel, getHighPassKernel } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const highPassMethod: MethodDefinition = {
  id: 'high-pass-filter',
  name: 'Spatial high-pass filter',
  unit: 2,
  family: 'spatial-sharpening',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'variant',
      label: 'Kernel type',
      default: 'standard',
      options: [
        { value: 'standard', label: 'Symmetric sharpening ([1,-2,1; -2,5,-2; 1,-2,1])' },
        { value: 'strong', label: 'Zero-sum high-pass ([-1,-1,-1; -1,8,-1; -1,-1,-1])' },
      ],
      description: 'Unit-sum symmetric sharpening mask vs pure zero-sum high-pass mask.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const variant = params.variant === 'strong' ? 'strong' : 'standard';
    const kernel = getHighPassKernel(variant);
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
    label: 'Symmetric spatial high-pass mask',
    operation: 'correlation',
    values: (params) => getHighPassKernel(params.variant === 'strong' ? 'strong' : 'standard'),
  },
  formula: {
    latex: 'w_{\\text{sharp}} = \\begin{bmatrix} 1 & -2 & 1 \\\\ -2 & 5 & -2 \\\\ 1 & -2 & 1 \\end{bmatrix}, \\quad \\sum w_{ij} = 1',
    symbols: [
      { symbol: '5', meaning: 'Positive centre weight keeping mean brightness when sum = 1' },
      { symbol: '-2, 1', meaning: 'Surround weights boosting high spatial frequencies' },
    ],
  },
  effects: {
    summary: 'Boosts high-frequency transitions and fine texture while amplifying noise.',
    noise: 'Strongly amplifies high-frequency noise and single-pixel outliers.',
    detail: 'Accentuates fine texture and micro-contrast.',
    edges: 'Creates bright/dark overshoot halos along sharp edges.',
  },
  whenToUse: 'Emphasizing edges and fine structure in clean, well-exposed images.',
  sideEffects: 'Zero-sum mask discards average brightness (flat regions turn black); unit-sum mask can clip near 0 and 255.',
  pythonEquivalent: `kernel = np.array([[1, -2, 1], [-2, 5, -2], [1, -2, 1]], dtype=np.float64)
out = np.clip(cv2.filter2D(img.astype(np.float64), -1, kernel), 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-spatial-sharpening',
};
