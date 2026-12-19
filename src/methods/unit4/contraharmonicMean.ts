import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRestorationFilter } from '../../core/unit4/restoration.ts';
import type { MethodDefinition } from '../types.ts';

export const contraharmonicMeanMethod: MethodDefinition = {
  id: 'contraharmonic-mean',
  name: 'Contraharmonic mean filter',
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
      description: 'Neighbourhood dimensions m × n.',
    },
    {
      kind: 'number',
      key: 'orderQ',
      label: 'Order Q',
      default: 1.5,
      min: -3,
      max: 3,
      step: 0.5,
      description: 'Positive Q removes dark pepper noise; negative Q removes bright salt noise.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const size = Number(params.size ?? 3);
    const q = Number(params.orderQ ?? 1.5);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applyRestorationFilter(plane, width, height, size, context.borderMode, 'contraharmonic-mean', q),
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
    latex: '\\hat{f}(x, y) = \\frac{\\sum_{(s,t) \\in S_{xy}} g(s, t)^{Q+1}}{\\sum_{(s,t) \\in S_{xy}} g(s, t)^Q}',
    symbols: [
      { symbol: 'Q', meaning: 'Filter order (Q=0 gives arithmetic mean; Q=-1 gives harmonic mean)' },
      { symbol: 'g(s, t)', meaning: 'Noisy pixel intensities inside S_xy' },
    ],
  },
  effects: {
    summary: 'Selectively removes either pepper noise (Q > 0) or salt noise (Q < 0), but not both simultaneously.',
    noise: 'Positive Q suppresses dark spikes while smearing bright ones; negative Q suppresses bright spikes while enlarging dark ones.',
    detail: 'Blurring is comparable to arithmetic mean at small |Q|.',
    edges: 'Shifts step edge positions slightly toward bright (Q > 0) or dark (Q < 0) regions.',
  },
  whenToUse: 'Unipolar impulse noise when you know whether the corruption is pepper-only or salt-only.',
  sideEffects: 'Choosing the wrong sign for Q severely worsens the impulse spikes.',
  pythonEquivalent: `num = cv2.boxFilter(np.power(img, q + 1), -1, (k, k))
den = cv2.boxFilter(np.power(img, q), -1, (k, k))
out = np.divide(num, den, out=np.zeros_like(num), where=den != 0)`,
  theoryId: 'unit4-restoration',
};
