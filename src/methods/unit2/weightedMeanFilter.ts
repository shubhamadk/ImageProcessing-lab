import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel, buildWeightedMeanKernel } from '../../core/unit2/spatial.ts';
import type { MethodDefinition } from '../types.ts';

export const weightedMeanFilterMethod: MethodDefinition = {
  id: 'weighted-mean-filter',
  name: 'Weighted average filter (3×3)',
  unit: 2,
  family: 'spatial-smoothing',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  usesBorderHandling: true,
  parameters: [],
  process: (input, width, height, channels, _params, context) => {
    const kernel = buildWeightedMeanKernel();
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
    label: '3×3 weighted average kernel (divisor 16)',
    operation: 'correlation',
    values: () => buildWeightedMeanKernel(),
  },
  formula: {
    latex: 'w = \\frac{1}{16} \\begin{bmatrix} 1 & 2 & 1 \\\\ 2 & 4 & 2 \\\\ 1 & 2 & 1 \\end{bmatrix}',
    symbols: [
      { symbol: '4', meaning: 'Highest weight at the centre pixel' },
      { symbol: '16', meaning: 'Sum of all 9 kernel weights' },
    ],
  },
  effects: {
    summary: 'Smooths random noise with less edge blur and fewer block artifacts than a 3×3 box.',
    noise: 'Attenuates Gaussian noise; slightly weaker smoothing than equal-weight 3×3.',
    detail: 'Retains centre-pixel detail better than an unweighted mean.',
    edges: 'Produces smoother, more isotropic edge roll-off than a box filter.',
  },
  whenToUse: 'Light denoising or pre-smoothing before edge detection when a 3×3 box feels too blocky.',
  sideEffects: 'Still blurs sharp corners and spreads impulse noise into small halos.',
  pythonEquivalent: `kernel = np.array([[1, 2, 1], [2, 4, 2], [1, 2, 1]], dtype=np.float64) / 16.0
out = cv2.filter2D(img, -1, kernel, borderType=cv2.BORDER_REFLECT_101)`,
  theoryId: 'unit2-spatial-smoothing',
};
