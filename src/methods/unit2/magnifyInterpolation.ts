import { magnifyImage } from '../../core/unit2/magnification.ts';
import type { MethodDefinition } from '../types.ts';

export const magnifyInterpolationMethod: MethodDefinition = {
  id: 'magnification-interpolation',
  name: 'Magnification by bilinear interpolation',
  unit: 2,
  family: 'geometric',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'select',
      key: 'scale',
      label: 'Scale factor',
      default: '2',
      options: [
        { value: '2', label: '2×' },
        { value: '3', label: '3×' },
        { value: '4', label: '4×' },
      ],
      description: 'Integer zoom factor computed by weighted averaging of the 4 nearest pixels.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const scale = Number(params.scale ?? 2);
    const res = magnifyImage(input, width, height, channels, context.colorMode, scale, 'bilinear');
    return {
      output: res.output,
      width: res.width,
      height: res.height,
      channels: res.channels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: { outputResolution: `${res.width} × ${res.height}` },
    };
  },
  formula: {
    latex: 'v = (1-w_x)(1-w_y)f_{00} + w_x(1-w_y)f_{10} + (1-w_x)w_yf_{01} + w_xw_yf_{11}',
    symbols: [
      { symbol: 'w_x, w_y', meaning: 'Fractional offsets in [0, 1) inside the 2×2 source cell' },
      { symbol: 'f_{ij}', meaning: 'Four surrounding input pixel intensities' },
    ],
  },
  effects: {
    summary: 'Eliminates blocky stair-steps via 4-neighbour linear weighting; slightly softens edges.',
    noise: 'Smooths pixel-level noise slightly between grid centres.',
    detail: 'Produces continuous gradations rather than pixel blocks.',
    edges: 'Avoids staircase jaggies at the cost of mild edge softening.',
  },
  whenToUse: 'Enlarging continuous-tone grayscale or colour images where smooth transitions look better than blocks.',
  sideEffects: 'Slight low-pass softening compared to bicubic or sharp vector edges.',
  pythonEquivalent: `out = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)`,
  theoryId: 'unit2-magnification',
};
