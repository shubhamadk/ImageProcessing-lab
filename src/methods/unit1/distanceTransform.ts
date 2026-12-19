import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { computeDistanceMap, type DistanceMetric } from '../../core/unit1/fundamentals.ts';
import type { MethodDefinition } from '../types.ts';

export const distanceTransformMethod: MethodDefinition = {
  id: 'u1-distance-map',
  name: 'Distance transform (D₄, D₈, Euclidean)',
  unit: 1,
  family: 'fundamentals',
  inputType: 'binary',
  parameters: [
    {
      kind: 'select',
      key: 'metric',
      label: 'Distance metric',
      default: 'euclidean',
      options: [
        { value: 'euclidean', label: 'Euclidean D_e' },
        { value: 'city-block', label: 'City-block D₄ (Manhattan)' },
        { value: 'chessboard', label: 'Chessboard D₈' },
      ],
      description: 'Metric measuring distance from each foreground pixel to the nearest background pixel.',
    },
    {
      kind: 'number',
      key: 'threshold',
      label: 'Binary threshold T',
      default: 128,
      min: 0,
      max: 255,
      step: 1,
      description: 'Explicit binarization step separating foreground (≥ T) from background (< T).',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const metric: DistanceMetric =
      params.metric === 'city-block' || params.metric === 'chessboard' ? params.metric : 'euclidean';
    const threshold = Number(params.threshold ?? 128);
    let maxD = 0;
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const dm = computeDistanceMap(plane, width, height, threshold, metric);
      maxD = dm.maxDistance;
      return dm.output;
    });
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'min-max',
      metadata: {
        Metric: metric,
        'Max distance': `${maxD.toFixed(1)} px`,
        'Binary T': threshold,
      },
    };
  },
  formula: {
    latex: 'D_e = \\sqrt{(x-s)^2 + (y-t)^2}, \\quad D_4 = |x-s| + |y-t|, \\quad D_8 = \\max(|x-s|, |y-t|)',
    symbols: [
      { symbol: 'D_e, D_4, D_8', meaning: 'Euclidean, city-block, and chessboard distances between pixels' },
    ],
  },
  effects: {
    summary: 'Shades every foreground pixel by its distance to the nearest background border (brightest at centers).',
    noise: 'Isolated foreground specks have small distance (dark); tiny holes reset distance to 0.',
    detail: 'Reveals medial ridges and inscribed shape radii.',
    edges: 'Zero at every boundary pixel; rises smoothly inward.',
  },
  whenToUse: 'Comparing D_e, D_4, and D_8 level-set shapes (circles, diamonds, squares) or finding object centers.',
  sideEffects: 'Requires explicit binary threshold T.',
  pythonEquivalent: `dist = cv2.distanceTransform(binary, cv2.DIST_L2, 5)`,
  theoryId: 'unit1-fundamentals',
};
