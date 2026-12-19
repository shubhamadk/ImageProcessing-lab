import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryDilate,
  binaryErode,
  binarySubtract,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const morphologicalGradientMethod: MethodDefinition = {
  id: 'morph-gradient',
  name: 'Morphological gradient',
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
      const dilated = binaryDilate(binary, width, height, se);
      const eroded = binaryErode(binary, width, height, se);
      return binary01ToFloat255(binarySubtract(dilated, eroded));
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
    latex: 'G(A) = (A \\oplus B) - (A \\ominus B)',
    symbols: [
      { symbol: 'A', meaning: 'Binary foreground image' },
      { symbol: 'B', meaning: 'Structuring element' },
      { symbol: 'G(A)', meaning: 'Band containing the pixels added by dilation and removed by erosion' },
    ],
  },
  effects: {
    summary: 'Produces a thick outline around foreground objects using dilation minus erosion.',
    noise: 'Small foreground specks also produce outlines.',
    detail: 'Highlights object details larger than the structuring element.',
    edges: 'Produces a thicker edge band than internal boundary extraction.',
  },
  whenToUse: 'Visualizing object outlines and emphasizing boundaries with controllable thickness.',
  sideEffects: 'The outline thickness and detail depend on the structuring element shape and size.',
  pythonEquivalent: 'out = cv2.dilate(binary, se) - cv2.erode(binary, se)',
  theoryId: 'unit5-morphology',
};