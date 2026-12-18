import { fromBinary, hitOrMiss, maskFromString, toBinary } from '../../core/morphology';
import type { MethodMeta, Params, RunFn } from '../types';

/** 3 × 3 patterns, rows top to bottom: 1 must be object, 0 must be background, x does not matter. */
const presets: Record<string, string> = {
  isolated: '000' + '010' + '000',
  endpoint: '0x0' + '010' + 'x1x',
  'corner-tl': '000' + '011' + '0x1',
  'left-edge': '0x1' + '011' + '0x1',
  hole: '111' + '101' + '111',
};

export const meta: MethodMeta = {
  id: 'hit-or-miss',
  name: 'Hit-or-miss transform',
  summary: 'Finds every place where a pattern of object and background pixels matches exactly.',
  unit: 5,
  family: 'shape-operations',
  input: 'binary',
  params: [
    {
      key: 'preset', label: 'Pattern', kind: 'select', default: 'isolated',
      explain: 'A ready-made pattern to search for. Choose custom to draw your own below.',
      options: [
        { value: 'isolated', label: 'Isolated pixel' }, { value: 'endpoint', label: 'End of a vertical line (open below)' }, { value: 'corner-tl', label: 'Top-left corner' },
        { value: 'left-edge', label: 'Left edge' }, { value: 'hole', label: 'One-pixel hole' }, { value: 'custom', label: 'Custom' },
      ],
    },
    { key: 'custom', label: 'Custom pattern', explain: 'Each cell is 1 (must be object), 0 (must be background) or × (does not matter). Click a cell to cycle through them.', kind: 'grid', gridSize: 3, gridStates: 3, default: '0x0' + '010' + 'x1x', enabledWhen: { key: 'preset', equals: 'custom' } },
  ],
  formula: 'A \\circledast B = (A \\ominus B_1) \\cap (A^c \\ominus B_2)',
  symbols: ['B₁: the cells that must be object; B₂: the cells that must be background', 'Aᶜ: the complement of A', '× cells belong to neither and are ignored'],
  effects: {
    noise: 'Finds isolated specks when searching for the isolated-pixel pattern.',
    detail: 'Marks only the positions where the full pattern matches.',
    edges: 'Corner and end-point patterns locate where outlines turn or stop.',
  },
  whenToUse: 'Use it to detect shapes: isolated points, line ends, corners, holes. It is also the building block of thinning, thickening, the convex hull and pruning.',
  sideEffects: 'The pattern must match exactly, so a one-pixel difference means a miss. Pixels outside the image count as background.',
  python: 'from scipy.ndimage import binary_hit_or_miss\nout = binary_hit_or_miss(A, structure1=must_be_object, structure2=must_be_background)',
  theoryId: 'unit5/hit-or-miss',
};

export const templateOf = (p: Params) => maskFromString(p.preset === 'custom' ? String(p.custom) : presets[String(p.preset)] ?? presets.isolated, 3);

export const run: RunFn = (input, width, height, params) => {
  const hits = hitOrMiss(toBinary(input), width, height, templateOf(params));
  const n = hits.reduce((a, v) => a + v, 0);
  return { image: fromBinary(hits), width, height, display: 'clip', kind: 'binary', extras: { note: `${n} match${n === 1 ? '' : 'es'} found.` } };
};
