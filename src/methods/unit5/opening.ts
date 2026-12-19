import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryOpening,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const openingMethod: MethodDefinition = {
  id: 'morph-opening',
  name: 'Opening',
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
      return binary01ToFloat255(binaryOpening(binary, width, height, se));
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
    latex: 'A \\circ B = (A \\ominus B) \\oplus B',
    symbols: [
      { symbol: '\\ominus, \\oplus', meaning: 'Erosion followed immediately by dilation with the same SE B' },
    ],
  },
  effects: {
    summary: 'Removes small white specks and thin protrusions while preserving the overall size of large shapes.',
    noise: 'Cleanly drops isolated foreground specks smaller than B.',
    detail: 'Breaks narrow isthmuses and smooths outward contour bumps.',
    edges: 'Rounds convex outer corners to the shape of the structuring element.',
  },
  whenToUse: 'Post-threshold cleanup to erase white foreground noise without shrinking valid objects.',
  sideEffects: 'Removes genuine thin structures smaller than the SE.',
  pythonEquivalent: `out = cv2.morphologyEx(binary, cv2.MORPH_OPEN, se)`,
  theoryId: 'unit5-morphology',
};
