import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryOpening,
  binarySubtract,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const whiteTophatMethod: MethodDefinition = {
  id: 'morph-white-tophat',
  name: 'Top-hat (white)',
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
      const opened = binaryOpening(binary, width, height, se);
      return binary01ToFloat255(binarySubtract(binary, opened));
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
    latex: 'T_w(A) = A - (A \\circ B)',
    symbols: [
      { symbol: 'A', meaning: 'Original binary image' },
      { symbol: 'B', meaning: 'Structuring element' },
      { symbol: 'A \\circ B', meaning: 'Opening of A by B' },
    ],
  },
  effects: {
    summary: 'Extracts small bright foreground details removed by morphological opening.',
    noise: 'Isolates small bright specks.',
    detail: 'Highlights thin protrusions and bright structures smaller than the SE.',
    edges: 'Can reveal narrow tips and small bright features along object contours.',
  },
  whenToUse: 'Finding small bright details, thin structures, and foreground noise.',
  sideEffects: 'Features large enough to survive opening will not appear in the result.',
  pythonEquivalent: 'out = binary - cv2.morphologyEx(binary, cv2.MORPH_OPEN, se)',
  theoryId: 'unit5-morphology',
};