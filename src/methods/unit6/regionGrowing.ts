import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applyRegionGrowing } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const regionGrowingMethod: MethodDefinition = {
  id: 'seg-region-growing',
  name: 'Region growing',
  unit: 6,
  family: 'thresholding-region',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'seedXFrac',
      label: 'Seed X position (%)',
      default: 50,
      min: 0,
      max: 100,
      step: 5,
      description: 'Horizontal coordinate of the starting seed pixel as % of image width.',
    },
    {
      kind: 'number',
      key: 'seedYFrac',
      label: 'Seed Y position (%)',
      default: 50,
      min: 0,
      max: 100,
      step: 5,
      description: 'Vertical coordinate of the starting seed pixel as % of image height.',
    },
    {
      kind: 'number',
      key: 'tolerance',
      label: 'Intensity tolerance ΔI',
      default: 24,
      min: 2,
      max: 90,
      step: 2,
      description: 'Adjacent pixels join the region if |f(x, y) - f(seed)| ≤ ΔI.',
    },
    {
      kind: 'select',
      key: 'connectivity',
      label: 'Connectivity',
      default: '8',
      options: [
        { value: '8', label: '8-connected' },
        { value: '4', label: '4-connected' },
      ],
      description: 'Neighbour expansion rule around the growing frontier.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const sx = Math.round((Number(params.seedXFrac ?? 50) / 100) * (width - 1));
    const sy = Math.round((Number(params.seedYFrac ?? 50) / 100) * (height - 1));
    const tolerance = Number(params.tolerance ?? 24);
    const conn: 4 | 8 = params.connectivity === '4' ? 4 : 8;
    let regionPixels = 0;
    let seedI = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const out = applyRegionGrowing(plane, width, height, sx, sy, tolerance, conn);
      regionPixels = out.regionPixels;
      seedI = out.seedIntensity;
      return out.output;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Seed: `(${sx}, ${sy}) I=${Math.round(seedI)}`,
        'Region area': `${regionPixels.toLocaleString()} px`,
      },
    };
  },
  formula: {
    latex: 'P(x, y): \\;|f(x, y) - f(x_s, y_s)| \\le \\Delta I',
    symbols: [
      { symbol: '(x_s, y_s)', meaning: 'Starting seed pixel coordinate' },
      { symbol: '\\Delta I', meaning: 'Maximum allowed intensity deviation from the seed' },
    ],
  },
  effects: {
    summary: 'Grows a single connected region outward from a seed pixel using intensity similarity (non-region dimmed).',
    noise: 'Single noisy boundary pixels can block growth or cause leaks if ΔI is too large.',
    detail: 'Follows organic, curved silhouettes smoothly without boxy grid artifacts.',
    edges: 'Stops cleanly at strong contrast boundaries where |ΔI| exceeds tolerance.',
  },
  whenToUse: 'Isolating a specific connected organ, sky, or object when you can place a seed inside it.',
  sideEffects: 'Sensitive to seed placement, tolerance choice, and weak gradients that let regions leak.',
  pythonEquivalent: `# BFS queue from (sx, sy) accepting unvisited neighbours within |img - seed_val| <= tol`,
  theoryId: 'unit6-thresholding-region',
};
