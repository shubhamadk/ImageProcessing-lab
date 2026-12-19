import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRestorationFilter } from '../../core/unit4/restoration.ts';
import type { MethodDefinition } from '../types.ts';

export const geometricMeanMethod: MethodDefinition = {
  id: 'geometric-mean',
  name: 'Geometric mean filter',
  unit: 4,
  family: 'noise-restoration',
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
      description: 'Side length of the rectangular neighbourhood S_xy.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyRestorationFilter(plane, width, height, size, context.borderMode, 'geometric-mean'),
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
    latex: '\\hat{f}(x, y) = \\left[ \\prod_{(s,t) \\in S_{xy}} g(s, t) \\right]^{\\frac{1}{mn}}',
    symbols: [
      { symbol: 'S_{xy}', meaning: 'm × n window centered at (x, y)' },
      { symbol: 'g(s, t)', meaning: 'Noisy input intensities inside the window' },
    ],
  },
  effects: {
    summary: 'Matches arithmetic smoothing on Gaussian noise while preserving slightly more image detail.',
    noise: 'Smooths Gaussian and uniform noise; turns any window containing a zero pixel to 0.',
    detail: 'Less aggressive blurring than the arithmetic mean on non-zero textures.',
    edges: 'Retains slightly sharper transitions than a same-size box filter, except near black pixels.',
  },
  whenToUse: 'Gaussian or multiplicative noise when no pure-black (0) pepper spikes are present.',
  sideEffects: 'A single 0-valued pixel in the neighbourhood forces the entire output pixel to 0.',
  pythonEquivalent: `log_img = np.log(np.maximum(img, 1e-6))
out = np.exp(cv2.boxFilter(log_img, -1, (k, k)))`,
  theoryId: 'unit4-restoration',
};
