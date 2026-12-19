import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { extractConnectedComponents } from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const connectedComponentsMethod: MethodDefinition = {
  id: 'morph-connected-components',
  name: 'Connected components',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'select',
      key: 'connectivity',
      label: 'Connectivity',
      default: '8',
      options: [
        { value: '8', label: '8-connectivity (includes diagonals)' },
        { value: '4', label: '4-connectivity (cardinal only)' },
      ],
      description: 'Rule determining whether diagonally touching pixels belong to the same object.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const conn: 4 | 8 = params.connectivity === '4' ? 4 : 8;
    let count = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const cc = extractConnectedComponents(binary, width, height, conn);
      count = cc.count;
      return cc.preview;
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
        'Components found': count,
        Connectivity: `${conn}-connected`,
      },
    };
  },
  formula: {
    latex: 'X_k = (X_{k-1} \\oplus B) \\cap A \\quad \\text{until } X_k = X_{k-1}',
    symbols: [
      { symbol: 'A', meaning: 'Foreground pixel set' },
      { symbol: 'B', meaning: '4- or 8-neighbour structuring element' },
    ],
  },
  effects: {
    summary: 'Counts and shades each distinct connected foreground object in its own gray level.',
    noise: 'Every isolated white speck registers as a separate component (open first to suppress noise).',
    detail: 'Preserves exact binary silhouettes while separating individual regions.',
    edges: 'Region boundaries unchanged; label shades jump across component gaps.',
  },
  whenToUse: 'Counting cells, coins, characters, or particles in a clean binary mask.',
  sideEffects: 'Touching objects merge into a single component unless separated by erosion/opening.',
  pythonEquivalent: `num_labels, labels = cv2.connectedComponents(binary, connectivity=8)`,
  theoryId: 'unit5-advanced-morphology',
};
