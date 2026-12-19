import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialKernel } from '../../core/unit2/spatial.ts';
import { buildLoGKernel, detectLoGZeroCrossings } from '../../core/unit6/segmentation.ts';
import type { MethodDefinition } from '../types.ts';

export const logEdgeMethod: MethodDefinition = {
  id: 'seg-log',
  name: 'Laplacian of Gaussian (LoG)',
  unit: 6,
  family: 'edge-detection',
  inputType: 'grayscale',
  usesBorderHandling: true,
  parameters: [
    {
      kind: 'number',
      key: 'sigma',
      label: 'Gaussian σ',
      default: 1.4,
      min: 0.6,
      max: 3.5,
      step: 0.2,
      description: 'Smoothing scale reducing noise sensitivity before second differentiation.',
    },
    {
      kind: 'select',
      key: 'mode',
      label: 'Output mode',
      default: 'zero-crossings',
      options: [
        { value: 'zero-crossings', label: 'Zero-crossing edge map' },
        { value: 'response-shift', label: 'Signed LoG response (shifted to 128)' },
      ],
      description: 'View raw Mexican-hat response or detect zero-crossings where sign flips across edges.',
    },
    {
      kind: 'number',
      key: 'slopeThreshold',
      label: 'Zero-crossing slope threshold',
      default: 8,
      min: 0,
      max: 60,
      step: 2,
      description: 'Filters out weak zero-crossings caused by tiny flat-region ripples.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const sigma = Number(params.sigma ?? 1.4);
    const mode = params.mode === 'response-shift' ? 'response-shift' : 'zero-crossings';
    const slopeThreshold = Number(params.slopeThreshold ?? 8);
    const size = Math.max(5, Math.min(11, Math.ceil(sigma * 3) * 2 + 1));
    const kernel = buildLoGKernel(size, sigma);
    let edgeCount = 0;

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const resp = applySpatialKernel(plane, width, height, kernel, context.borderMode, 'correlation');
      if (mode === 'response-shift') {
        let maxAbs = 0;
        for (let i = 0; i < resp.length; i++) {
          const a = Math.abs(resp[i]!);
          if (a > maxAbs) maxAbs = a;
        }
        const scale = maxAbs > 1e-12 ? 127 / maxAbs : 0;
        const shifted = new Float64Array(resp.length);
        for (let i = 0; i < resp.length; i++) shifted[i] = 128 + resp[i]! * scale;
        return shifted;
      }
      const zc = detectLoGZeroCrossings(resp, width, height, slopeThreshold);
      for (let i = 0; i < zc.length; i++) if (zc[i]! > 0) edgeCount++;
      return zc;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: mode === 'response-shift' ? 'shift-scale' : 'clip',
      metadata: {
        'Kernel size': `${size} × ${size} (σ=${sigma})`,
        ...(mode === 'zero-crossings' ? { 'Edge pixels': edgeCount.toLocaleString() } : {}),
      },
    };
  },
  formula: {
    latex: '\\nabla^2 G(x, y) = \\left( \\frac{x^2 + y^2 - 2\\sigma^2}{\\sigma^4} \\right) e^{-\\frac{x^2 + y^2}{2\\sigma^2}}',
    symbols: [
      { symbol: '\\sigma', meaning: 'Scale parameter controlling pre-smoothing before Laplacian differentiation' },
    ],
  },
  effects: {
    summary: 'Combines Gaussian smoothing and second-derivative zero-crossings to find closed 1-pixel edges.',
    noise: 'Far more robust to high-frequency noise than an unsmoothed Laplacian.',
    detail: 'Small σ captures fine details; larger σ isolates only major structural contours.',
    edges: 'Produces thin closed edge loops along step boundaries.',
  },
  whenToUse: 'Marr–Hildreth edge detection when closed zero-crossing contours are desirable.',
  sideEffects: 'Zero-crossings can form spurious loops ("spaghetti effect") on noisy textures if slope threshold is too low.',
  pythonEquivalent: `blur = cv2.GaussianBlur(img, (0, 0), sigma)
log_resp = cv2.Laplacian(blur, cv2.CV_64F)`,
  theoryId: 'unit6-edge-detection',
};
