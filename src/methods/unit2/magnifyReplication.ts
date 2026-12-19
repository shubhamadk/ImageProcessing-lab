import { magnifyImage } from '../../core/unit2/magnification.ts';
import type { MethodDefinition } from '../types.ts';

export const magnifyReplicationMethod: MethodDefinition = {
  id: 'magnification-replication',
  name: 'Magnification by replication',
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
      description: 'Integer zoom factor; each pixel becomes an s × s block.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const scale = Number(params.scale ?? 2);
    const res = magnifyImage(input, width, height, channels, context.colorMode, scale, 'replication');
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
    latex: 'g(x\', y\') = f\\!\\left(\\left\\lfloor \\frac{x\'}{s} \\right\\rfloor, \\left\\lfloor \\frac{y\'}{s} \\right\\rfloor\\right)',
    symbols: [
      { symbol: 's', meaning: 'Integer magnification factor' },
      { symbol: '(x\', y\')', meaning: 'Output coordinates' },
    ],
  },
  effects: {
    summary: 'Duplicates pixels into s×s blocks; zero blur, introduces stair-stepped edges.',
    noise: 'Preserves exact pixel intensities and scales noise into s × s blocks.',
    detail: 'Adds no smoothing; preserves original crisp grid values.',
    edges: 'Produces visible staircase aliasing along diagonal edges.',
  },
  whenToUse: 'Inspecting individual pixel values or resizing binary/label masks without inventing intermediate gray levels.',
  sideEffects: 'Blocky checkerboard appearance on continuous-tone photographs.',
  pythonEquivalent: `out = np.repeat(np.repeat(img, scale, axis=0), scale, axis=1)`,
  theoryId: 'unit2-magnification',
};
