import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  binaryClosing,
  buildStructuringElement,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput, resolveSeShape, SE_PARAMS } from './helpers.ts';

export const closingMethod: MethodDefinition = {
  id: 'morph-closing',
  name: 'Closing',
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
      return binary01ToFloat255(binaryClosing(binary, width, height, se));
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
    latex: 'A \\bullet B = (A \\oplus B) \\ominus B',
    symbols: [
      { symbol: '\\oplus, \\ominus', meaning: 'Dilation followed immediately by erosion with the same SE B' },
    ],
  },
  effects: {
    summary: 'Fills tiny dark holes and fuses narrow breaks while keeping outer object sizes nearly unchanged.',
    noise: 'Eliminates small interior background pinholes.',
    detail: 'Smooths narrow inward gulfs and joins closely separated fragments.',
    edges: 'Fills concave notches smaller than B.',
  },
  whenToUse: 'Sealing small cracks or pinholes inside segmented binary regions.',
  sideEffects: 'Can fuse distinct objects that sit closer together than the SE width.',
  pythonEquivalent: `out = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, se)`,
  theoryId: 'unit5-morphology',
};
