import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyCannyEdgeDetector } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const cannyEdgeMethod: MethodDefinition = {
  id: 'seg-canny',
  name: 'Canny edge detector',
  unit: 6,
  family: 'edge-detection',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'number',
      key: 'sigma',
      label: 'Gaussian smoothing σ',
      default: 1.2,
      min: 0.6,
      max: 3.0,
      step: 0.2,
      description: 'Reduces noise before computing Sobel gradients.',
    },
    {
      kind: 'number',
      key: 'lowThreshold',
      label: 'Low hysteresis threshold T_L',
      default: 40,
      min: 5,
      max: 180,
      step: 5,
      description: 'Weak edges above T_L survive only when connected to a strong edge.',
    },
    {
      kind: 'number',
      key: 'highThreshold',
      label: 'High hysteresis threshold T_H',
      default: 100,
      min: 15,
      max: 250,
      step: 5,
      description: 'Pixels above T_H are guaranteed strong edge seeds.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const sigma = Number(params.sigma ?? 1.2);
    const lowT = Number(params.lowThreshold ?? 40);
    const highT = Math.max(lowT, Number(params.highThreshold ?? 100));
    let edgePixels = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const result = applyCannyEdgeDetector(
        plane,
        width,
        height,
        sigma,
        lowT,
        highT,
        context.borderMode,
      );
      edgePixels = result.edgePixels;
      return result.edges;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Edge pixels': edgePixels.toLocaleString(),
        Thresholds: `T_L=${lowT}, T_H=${highT}`,
      },
    };
  },
  formula: {
    latex: 'M = \\sqrt{G_x^2 + G_y^2}, \\quad \\alpha = \\operatorname{atan2}(G_y, G_x)',
    symbols: [
      { symbol: 'M, \\alpha', meaning: 'Gradient magnitude and quantized direction for non-maximum suppression' },
      { symbol: 'T_L, T_H', meaning: 'Double hysteresis thresholds linking weak edges to strong contours' },
    ],
  },
  effects: {
    summary: 'Multi-stage optimal edge detector yielding thin, well-connected 1-pixel binary contours.',
    noise: 'Gaussian smoothing + hysteresis thresholding suppress false noise speckles cleanly.',
    detail: 'Non-maximum suppression thins thick gradient ridges to single-pixel width.',
    edges: 'Best overall edge localization and low false-response rate among classical detectors.',
  },
  whenToUse: 'Default choice whenever clean, thin binary edge maps are needed for line detection or shape analysis.',
  sideEffects: 'Requires tuning σ, T_L, and T_H; very large σ slightly displaces corners.',
  pythonEquivalent: `edges = cv2.Canny(img, low_thresh, high_thresh)`,
  theoryId: 'unit6-edge-detection',
};
