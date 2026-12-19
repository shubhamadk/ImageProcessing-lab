import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryErode,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const erosionMethod: MethodDefinition = {
  id: 'morph-erosion',
  name: 'Erosion',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [...BINARY_THRESHOLD_PARAMS, ...SE_PARAMS],
  process: (input, width, height, channels, params, context) => {
    const shape = resolveSeShape(params.seShape);
    const size = Number(params.seSize ?? 3);
    const se = buildStructuringElement(shape, size);
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      return binary01ToFloat255(binaryErode(binary, width, height, se));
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
        SE: `${shape} (${size}×${size})`,
      },
    };
  },
  formula: {
    latex: 'A \\ominus B = \\{ z \\mid (B)_z \\subseteq A \\}',
    symbols: [
      { symbol: 'A', meaning: 'Foreground pixel set after explicit thresholding' },
      { symbol: 'B', meaning: 'Structuring element probe' },
    ],
  },
  effects: {
    summary: 'Shrinks foreground regions and removes isolated specks smaller than the structuring element.',
    noise: 'Erases small white salt specks and thin protruding bridges.',
    detail: 'Removes fine bright strokes thinner than the SE width.',
    edges: 'Pulls outer boundaries inward by roughly half the SE size.',
  },
  whenToUse: 'Stripping tiny white noise dots or separating objects joined by thin pixel bridges.',
  sideEffects: 'Shrinks all valid foreground shapes and enlarges interior black holes.',
  pythonEquivalent: `se = cv2.getStructuringElement(cv2.MORPH_RECT, (k, k))
out = cv2.erode(binary, se)`,
  theoryId: 'unit5-morphology',
};
