import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyGradientFilter, getGradientKernels, type GradientOperator } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const gradientFilterMethod: MethodDefinition = {
  id: 'gradient-filter',
  name: 'Gradient magnitude (Sobel / Prewitt / Roberts)',
  unit: 2,
  family: 'spatial-sharpening',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'operator',
      label: 'Gradient operator',
      default: 'sobel',
      options: [
        { value: 'sobel', label: 'Sobel (3×3 weighted)' },
        { value: 'prewitt', label: 'Prewitt (3×3 uniform)' },
        { value: 'roberts', label: 'Roberts cross (2×2 diagonal)' },
      ],
      description: 'Pair of directional derivative masks Gx and Gy.',
    },
    {
      kind: 'select',
      key: 'magnitude',
      label: 'Magnitude norm',
      default: 'l2',
      options: [
        { value: 'l2', label: 'Euclidean sqrt(Gx^2 + Gy^2)' },
        { value: 'l1', label: 'City-block approx |Gx| + |Gy|' },
      ],
      description: 'How horizontal and vertical derivative responses are combined.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const op = (params.operator as GradientOperator | undefined) ?? 'sobel';
    const mag = params.magnitude === 'l1' ? 'l1' : 'l2';
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      applyGradientFilter(plane, width, height, op, mag, context.borderMode),
    );
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
    };
  },
  kernel: {
    label: 'Horizontal gradient mask Gx (paired with Gy)',
    operation: 'correlation',
    values: (params) => {
      const op = (params.operator as GradientOperator | undefined) ?? 'sobel';
      return getGradientKernels(op).gx;
    },
  },
  formula: {
    latex: '|\\nabla f| = \\sqrt{G_x^2 + G_y^2} \\approx |G_x| + |G_y|',
    symbols: [
      { symbol: 'G_x', meaning: 'Horizontal first-derivative response' },
      { symbol: 'G_y', meaning: 'Vertical first-derivative response' },
    ],
  },
  effects: {
    summary: 'Extracts edge magnitude; zero in flat regions, thick along intensity ramps, sensitive to noise.',
    noise: 'Roberts is highly noise-sensitive; Sobel suppresses noise slightly via 1-2-1 smoothing.',
    detail: 'Suppresses constant regions and emphasizes rapid spatial changes.',
    edges: 'Highlights step and ramp edges brightly; produces thicker edges than second derivatives.',
  },
  whenToUse: 'Measuring edge strength and orientation for segmentation or feature extraction.',
  sideEffects: 'Constant regions become black and high gradient peaks clip at 255 unless normalized.',
  pythonEquivalent: `gx = cv2.filter2D(img.astype(np.float64), -1, kx, borderType=cv2.BORDER_REFLECT_101)
gy = cv2.filter2D(img.astype(np.float64), -1, ky, borderType=cv2.BORDER_REFLECT_101)
mag = np.clip(np.hypot(gx, gy), 0, 255).astype(np.uint8)`,
  theoryId: 'unit2-spatial-sharpening',
};
