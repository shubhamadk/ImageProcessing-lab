import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel } from '../../core/unit2/spatial.ts';
import { buildPointDetectionKernel } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const pointDetectionMethod: MethodDefinition = {
  id: 'seg-point-detection',
  name: 'Point detection',
  unit: 6,
  family: 'edge-detection',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'number',
      key: 'threshold',
      label: 'Response threshold T',
      default: 120,
      min: 0,
      max: 500,
      step: 5,
      description: 'Displays isolated points where |R(x, y)| ≥ T; set 0 to view raw scaled magnitude.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const threshold = Number(params.threshold ?? 120);
    const k = buildPointDetectionKernel();
    let count = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const resp = applySpatialKernel(plane, width, height, k, context.borderMode, 'correlation');
      const out = new Float64Array(resp.length);
      for (let i = 0; i < resp.length; i++) {
        const a = Math.abs(resp[i]!);
        if (threshold === 0) {
          out[i] = Math.min(255, a * 0.5);
        } else if (a >= threshold) {
          out[i] = 255;
          count++;
        }
      }
      return out;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: threshold === 0 ? 'abs-scale' : 'clip',
      metadata: {
        Threshold: threshold,
        ...(threshold > 0 ? { 'Detected pixels': count } : {}),
      },
    };
  },
  kernel: {
    label: 'Isolated-point Laplacian mask',
    operation: 'correlation',
    values: () => buildPointDetectionKernel(),
  },
  formula: {
    latex: 'R = 8 z_5 - \\sum_{i \\neq 5} z_i, \\quad \\text{point if } |R| \\ge T',
    symbols: [
      { symbol: 'z_5', meaning: 'Centre pixel intensity inside 3×3 window' },
      { symbol: 'T', meaning: 'Positive detection threshold' },
    ],
  },
  effects: {
    summary: 'Responds strongly to isolated bright or dark pixels differing sharply from all 8 neighbours.',
    noise: 'Triggers on every salt-and-pepper noise spike.',
    detail: 'Zeroes constant regions completely because mask weights sum to 0.',
    edges: 'Gives moderate response along corners and ends of thin strokes.',
  },
  whenToUse: 'Finding tiny isolated defects or specks on otherwise uniform backgrounds.',
  sideEffects: 'Very sensitive to impulse noise.',
  pythonEquivalent: `kernel = np.array([[-1,-1,-1],[-1,8,-1],[-1,-1,-1]], dtype=np.float64)
out = (np.abs(cv2.filter2D(img, cv2.CV_64F, kernel)) >= T).astype(np.uint8) * 255`,
  theoryId: 'unit6-edge-detection',
};
