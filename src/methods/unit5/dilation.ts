import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryDilate,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const dilationMethod: MethodDefinition = {
  id: 'morph-dilation',
  name: 'Dilation',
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
      return binary01ToFloat255(binaryDilate(binary, width, height, se));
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
    latex: 'A \\oplus B = \\{ z \\mid (\\hat{B})_z \\cap A \\neq \\emptyset \\}',
    symbols: [
      { symbol: '\\hat{B}', meaning: 'Structuring element reflected about its origin' },
      { symbol: 'A', meaning: 'Binary foreground set' },
    ],
  },
  effects: {
    summary: 'Grows foreground regions, bridges narrow gaps, and fills tiny black pinholes.',
    noise: 'Closes small dark gaps inside foreground shapes; enlarges white specks.',
    detail: 'Thickens fine lines and merges nearby foreground fragments.',
    edges: 'Pushes outer boundaries outward by half the SE width.',
  },
  whenToUse: 'Reconnecting broken character strokes or bridging narrow breaks after thresholding.',
  sideEffects: 'Inflates object areas and can merge adjacent distinct shapes.',
  pythonEquivalent: `se = cv2.getStructuringElement(cv2.MORPH_RECT, (k, k))
out = cv2.dilate(binary, se)`,
  theoryId: 'unit5-morphology',
};
