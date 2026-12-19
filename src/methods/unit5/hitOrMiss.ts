import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  binary01ToFloat255,
  buildHitOrMissPreset,
  hitOrMiss3x3,
} from '../../core/unit5/morphology.ts';
import type { MethodDefinition } from '../types.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from './helpers.ts';

export const hitOrMissMethod: MethodDefinition = {
  id: 'morph-hit-or-miss',
  name: 'Hit-or-miss transform',
  unit: 5,
  family: 'morphology',
  inputType: 'binary',
  parameters: [
    ...BINARY_THRESHOLD_PARAMS,
    {
      kind: 'select',
      key: 'preset',
      label: 'Pattern template (B₁, B₂)',
      default: 'tl-corner',
      options: [
        { value: 'tl-corner', label: 'Top-left corner' },
        { value: 'tr-corner', label: 'Top-right corner' },
        { value: 'bl-corner', label: 'Bottom-left corner' },
        { value: 'br-corner', label: 'Bottom-right corner' },
        { value: 'isolated-fg', label: 'Isolated foreground pixel' },
        { value: 'endpoint', label: 'Stroke endpoint' },
      ],
      description: 'Specific 3×3 foreground (hit) / background (miss) template to detect.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const preset =
      params.preset === 'tr-corner' ||
      params.preset === 'bl-corner' ||
      params.preset === 'br-corner' ||
      params.preset === 'isolated-fg' ||
      params.preset === 'endpoint'
        ? params.preset
        : 'tl-corner';
    const template = buildHitOrMissPreset(preset);
    let hitsCount = 0;
    let binLabel = '';

    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      binLabel = modeLabel;
      const out = hitOrMiss3x3(binary, width, height, template);
      for (let i = 0; i < out.length; i++) if (out[i] === 1) hitsCount++;
      return binary01ToFloat255(out);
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
        'Matched locations': hitsCount,
      },
    };
  },
  formula: {
    latex: 'A \\circledast B = (A \\ominus B_1) \\cap (A^c \\ominus B_2)',
    symbols: [
      { symbol: 'B_1', meaning: 'Structuring element that must match foreground (1)' },
      { symbol: 'B_2', meaning: 'Disjoint structuring element that must match background (0)' },
    ],
  },
  effects: {
    summary: 'Locates exact 3×3 binary pixel configurations such as corners, isolated specks, or line endpoints.',
    noise: 'Single-pixel noise breaks exact template matches; smooth binary masks first.',
    detail: 'Outputs sparse white markers precisely at matching pattern origins.',
    edges: 'Corner presets fire strictly on crisp orthogonal vertices.',
  },
  whenToUse: 'Exact binary pattern detection and the building block for thinning, thickening, and pruning.',
  sideEffects: 'Very sensitive to slight rotations or 1-pixel ragged edges.',
  pythonEquivalent: `out = cv2.morphologyEx(binary, cv2.MORPH_HITMISS, kernel)`,
  theoryId: 'unit5-morphology',
};
