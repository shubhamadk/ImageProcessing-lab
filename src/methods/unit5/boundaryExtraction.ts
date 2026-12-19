import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  buildStructuringElement,
  morphologicalBoundary,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const boundaryExtractionMethod: MethodDefinition = {
  id: 'morph-boundary',
  name: 'Boundary extraction',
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
      return binary01ToFloat255(morphologicalBoundary(binary, width, height, se));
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
    latex: '\\beta(A) = A - (A \\ominus B)',
    symbols: [
      { symbol: '\\beta(A)', meaning: 'Internal morphological boundary of foreground set A' },
      { symbol: 'B', meaning: 'Structuring element (3×3 square gives 8-connected boundary; cross gives 4-connected)' },
    ],
  },
  effects: {
    summary: 'Extracts clean closed 1-pixel (or thicker for larger SE) inner outlines of binary shapes.',
    noise: 'Outlines every stray foreground speck as its own tiny loop.',
    detail: 'Discards solid interior fill leaving only perimeter pixels.',
    edges: 'Produces strictly closed binary contours.',
  },
  whenToUse: 'Finding object outlines for chain codes, perimeter measurement, or shape descriptors.',
  sideEffects: 'Sensitive to binary noise specks; run opening first if specks appear.',
  pythonEquivalent: `boundary = binary - cv2.erode(binary, se)`,
  theoryId: 'unit5-advanced-morphology',
};
