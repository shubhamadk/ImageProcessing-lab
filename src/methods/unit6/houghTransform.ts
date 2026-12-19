import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyHoughLines } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const houghTransformMethod: MethodDefinition = {
  id: 'seg-hough',
  name: 'Hough transform (lines)',
  unit: 6,
  family: 'edge-detection',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'select',
      key: 'view',
      label: 'Display view',
      default: 'overlay',
      options: [
        { value: 'overlay', label: 'Detected lines overlaid on input' },
        { value: 'accumulator', label: 'Hough parameter space (θ, ρ)' },
      ],
      description: 'Inspect bright voting peaks in (θ, ρ) space or projected straight lines.',
    },
    {
      kind: 'number',
      key: 'numLines',
      label: 'Max detected lines',
      default: 6,
      min: 1,
      max: 16,
      step: 1,
      description: 'Number of top accumulator peaks to draw.',
    },
    {
      kind: 'number',
      key: 'edgeThreshold',
      label: 'Canny edge threshold',
      default: 90,
      min: 30,
      max: 200,
      step: 10,
      description: 'Edge strength threshold feeding the Hough accumulator.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const view = params.view === 'accumulator' ? 'accumulator' : 'overlay';
    const numLines = Number(params.numLines ?? 6);
    const edgeThreshold = Number(params.edgeThreshold ?? 90);
    let topVotes = 0;
    let detected = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const h = applyHoughLines(
        plane,
        width,
        height,
        edgeThreshold,
        numLines,
        view,
        context.borderMode,
      );
      topVotes = h.topVotes;
      detected = h.detectedLines;
      return h.output;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: view === 'accumulator' ? 'min-max' : 'clip',
      metadata: {
        'Peak votes': topVotes,
        'Lines drawn': detected,
      },
    };
  },
  formula: {
    latex: '\\rho = x \\cos\\theta + y \\sin\\theta',
    symbols: [
      { symbol: '\\rho', meaning: 'Perpendicular distance from the origin to the line' },
      { symbol: '\\theta', meaning: 'Normal angle in [-90°, 90°)' },
    ],
  },
  effects: {
    summary: 'Maps collinear edge pixels into intersecting sinusoids that vote for dominant straight lines.',
    noise: 'Robust to missing segments, gaps, and random isolated noise points.',
    detail: 'Ignores curved textures without strong collinear support.',
    edges: 'Links broken straight edges cleanly into continuous global lines.',
  },
  whenToUse: 'Finding dominant straight edges (roads, document borders, building walls) even across occlusions.',
  sideEffects: 'Accumulator voting is slower on dense textures; detects infinite lines rather than finite segments.',
  pythonEquivalent: `lines = cv2.HoughLines(edges, 1, np.pi/180, threshold=100)`,
  theoryId: 'unit6-edge-detection',
};
