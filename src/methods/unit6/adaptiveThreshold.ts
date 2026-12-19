import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyAdaptiveThreshold } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const adaptiveThresholdMethod: MethodDefinition = {
  id: 'seg-adaptive-threshold',
  name: 'Adaptive local thresholding',
  unit: 6,
  family: 'thresholding-region',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'windowSize',
      label: 'Local window size',
      default: 21,
      min: 5,
      max: 61,
      step: 2,
      description: 'Odd width of the neighbourhood used to compute the local mean intensity.',
    },
    {
      kind: 'number',
      key: 'offsetC',
      label: 'Constant offset C',
      default: 8,
      min: -20,
      max: 40,
      step: 1,
      description: 'Subtracted from local mean: pixel is foreground if f(x, y) > mean - C.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const windowSize = Number(params.windowSize ?? 21);
    const offsetC = Number(params.offsetC ?? 8);

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      applyAdaptiveThreshold(plane, width, height, windowSize, offsetC),
    );

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Window: `${windowSize} × ${windowSize}`,
        'Offset C': offsetC,
      },
    };
  },
  formula: {
    latex: 'g(x, y) = \\begin{cases} 1 & f(x, y) > \\bar{f}_W(x, y) - C \\\\ 0 & \\text{otherwise} \\end{cases}',
    symbols: [
      { symbol: '\\bar{f}_W', meaning: 'Local window mean computed in O(1) per pixel via integral image' },
      { symbol: 'C', meaning: 'Positive bias keeping uniform background cleanly white/black' },
    ],
  },
  effects: {
    summary: 'Thresholds every pixel against its own local mean to defeat strong shadows and uneven lighting.',
    noise: 'Small C values leave textured speckles in blank regions; raise C to suppress background grain.',
    detail: 'Preserves fine printed text across shaded pages dramatically better than Otsu.',
    edges: 'Produces crisp local boundaries regardless of global illumination drift.',
  },
  whenToUse: 'Scanned/photographed documents with shadows, gradients, or varying brightness.',
  sideEffects: 'Large completely uniform dark regions can threshold inconsistently unless window size exceeds object width.',
  pythonEquivalent: `out = cv2.adaptiveThreshold(img, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, block, C)`,
  theoryId: 'unit6-thresholding-region',
};
