import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel } from '../../core/unit2/spatial.ts';
import { buildLineDetectionKernel } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const lineDetectionMethod: MethodDefinition = {
  id: 'seg-line-detection',
  name: 'Line detection (directional)',
  unit: 6,
  family: 'edge-detection',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'direction',
      label: 'Line orientation',
      default: 'horizontal',
      options: [
        { value: 'horizontal', label: 'Horizontal (0°)' },
        { value: 'plus45', label: '+45° diagonal' },
        { value: 'vertical', label: 'Vertical (90°)' },
        { value: 'minus45', label: '-45° diagonal' },
      ],
      description: '3×3 mask tuned to thin 1-pixel lines at the chosen angle.',
    },
    {
      kind: 'number',
      key: 'threshold',
      label: 'Response threshold T',
      default: 0,
      min: 0,
      max: 400,
      step: 10,
      description: '0 shows continuous |R| scaled to 0–255; >0 outputs a binary mask where |R| ≥ T.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const dir =
      params.direction === 'plus45' ||
      params.direction === 'vertical' ||
      params.direction === 'minus45'
        ? params.direction
        : 'horizontal';
    const threshold = Number(params.threshold ?? 0);
    const k = buildLineDetectionKernel(dir);

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const resp = applySpatialKernel(plane, width, height, k, context.borderMode, 'correlation');
      const out = new Float64Array(resp.length);
      for (let i = 0; i < resp.length; i++) {
        const a = Math.abs(resp[i]!);
        out[i] = threshold === 0 ? a : a >= threshold ? 255 : 0;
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
        Orientation: dir,
        Threshold: threshold === 0 ? 'Continuous |R|' : threshold,
      },
    };
  },
  kernel: {
    label: 'Directional 3×3 line mask',
    operation: 'correlation',
    values: (params) => {
      const d =
        params.direction === 'plus45' ||
        params.direction === 'vertical' ||
        params.direction === 'minus45'
          ? params.direction
          : 'horizontal';
      return buildLineDetectionKernel(d);
    },
  },
  formula: {
    latex: 'R_i = \\sum_{k=1}^{9} w_{ik} z_k, \\quad \\sum w_{ik} = 0',
    symbols: [
      { symbol: 'w_{ik}', meaning: 'Weights with +2 along target orientation and -1 elsewhere' },
    ],
  },
  effects: {
    summary: 'Highlights thin lines aligned with the selected orientation while cancelling constant regions.',
    noise: 'Zero-sum weights still respond moderately to isolated salt/pepper spikes.',
    detail: 'Emphasizes 1-pixel strokes strongly oriented at 0°, +45°, 90°, or -45°.',
    edges: 'Suppresses uniform background; responds along step edges aligned with the mask.',
  },
  whenToUse: 'Detecting thin directional scratches, grid lines, or circuit traces before thresholding.',
  sideEffects: 'Responds weakly to perpendicular lines and strongly to bright/dark noise specks.',
  pythonEquivalent: `resp = np.abs(cv2.filter2D(img, cv2.CV_64F, line_kernel))`,
  theoryId: 'unit6-edge-detection',
};
