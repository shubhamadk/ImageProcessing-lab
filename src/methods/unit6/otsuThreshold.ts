import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { computeOtsuThreshold } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const otsuThresholdMethod: MethodDefinition = {
  id: 'seg-otsu',
  name: 'Otsu thresholding',
  unit: 6,
  family: 'thresholding-region',
  inputType: 'grayscale',
  parameters: [],
  process: (input, width, height, channels, _params, context) => {
    let t = 0;
    let betweenVar = 0;
    let eta = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const otsu = computeOtsuThreshold(plane);
      t = otsu.threshold;
      betweenVar = otsu.betweenClassVariance;
      eta = otsu.separabilityEta;
      return otsu.binary;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Optimal T*': t,
        'Between-class σ_B²': betweenVar.toFixed(1),
        'Separability η': eta.toFixed(3),
      },
    };
  },
  formula: {
    latex: '\\sigma_B^2(t) = \\omega_0(t)\\,\\omega_1(t)\\,\\bigl[\\mu_0(t) - \\mu_1(t)\\bigr]^2',
    symbols: [
      { symbol: '\\omega_0, \\omega_1', meaning: 'Cumulative class probabilities below and above t' },
      { symbol: '\\eta = \\sigma_B^2 / \\sigma_T^2', meaning: 'Normalized bimodality / separability measure in [0, 1]' },
    ],
  },
  effects: {
    summary: 'Finds the mathematically optimal global threshold maximizing between-class intensity variance.',
    noise: 'Sensitive to heavy noise blurring histogram valleys; smooth slightly before Otsu if noisy.',
    detail: 'Outputs a clean binary silhouette with exact separability metric η.',
    edges: 'Sharp object boundaries when histogram is genuinely bimodal.',
  },
  whenToUse: 'Standard automatic global thresholding for documents, microscopy, and bimodal scenes.',
  sideEffects: 'Fails on uneven illumination or when one class is tiny relative to the background.',
  pythonEquivalent: `T, binary = cv2.threshold(img, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)`,
  theoryId: 'unit6-thresholding-region',
};
