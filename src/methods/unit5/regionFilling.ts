import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { binary01ToFloat255, fillHoles } from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const regionFillingMethod: MethodDefinition = {
  id: 'morph-region-filling',
  name: 'Region (hole) filling',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'select',
      key: 'connectivity',
      label: 'Background connectivity',
      default: '4',
      options: [
        { value: '4', label: '4-connected (fills inside 8-connected loops)' },
        { value: '8', label: '8-connected (fills inside 4-connected loops)' },
      ],
      description: 'Connectivity used to flood background pixels reachable from the image border.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const conn: 4 | 8 = params.connectivity === '8' ? 8 : 4;
    let filled = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const out = fillHoles(binary, width, height, conn);
      filled = out.filledPixels;
      return binary01ToFloat255(out.output);
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Binarization: binLabel,
        'Filled hole pixels': filled.toLocaleString(),
      },
    };
  },
  formula: {
    latex: 'X_k = (X_{k-1} \\oplus B) \\cap A^c, \\quad \\text{filled} = A \\cup X_{\\text{conv}}',
    symbols: [
      { symbol: 'A^c', meaning: 'Background complement constraining geodesic dilation' },
      { symbol: 'X_k', meaning: 'Iteratively reconstructed interior hole region' },
    ],
  },
  effects: {
    summary: 'Fills every enclosed interior black hole inside white objects without altering outer boundaries.',
    noise: 'Removes isolated black holes completely regardless of size.',
    detail: 'Preserves external contours exactly.',
    edges: 'Leaves outer edges completely untouched.',
  },
  whenToUse: 'Turning hollow rings or incomplete foreground blobs into solid masks.',
  sideEffects: 'Holes touching the image border are treated as exterior background and remain unfilled.',
  pythonEquivalent: `# Geodesic flood-fill from border background, then invert unreachable pixels into foreground`,
  theoryId: 'unit5-advanced-morphology',
};
