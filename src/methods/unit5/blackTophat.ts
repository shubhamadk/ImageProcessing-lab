import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryClosing,
  binarySubtract,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const blackTophatMethod: MethodDefinition = {
  id: 'morph-black-tophat',
  name: 'Top-hat (black)',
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
      const closed = binaryClosing(binary, width, height, se);
      return binary01ToFloat255(binarySubtract(closed, binary));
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
        SE: `${shape} (${size}x${size})`,
      },
    };
  },
  formula: {
    latex: 'T_b(A) = (A \\bullet B) - A',
    symbols: [
      { symbol: 'A', meaning: 'Original binary image' },
      { symbol: 'B', meaning: 'Structuring element' },
      { symbol: 'A \\bullet B', meaning: 'Closing of A by B' },
    ],
  },
  effects: {
    summary: 'Extracts small dark gaps and holes filled by morphological closing.',
    noise: 'Isolates small dark holes and pinholes.',
    detail: 'Highlights narrow gaps, notches, and dark regions smaller than the SE.',
    edges: 'Can reveal small inward notches and breaks in object contours.',
  },
  whenToUse: 'Finding small dark holes, gaps, and notches in binary objects.',
  sideEffects: 'Dark regions too large to be filled by closing remain absent from the result.',
  pythonEquivalent: 'out = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, se) - binary',
  theoryId: 'unit5-morphology',
};