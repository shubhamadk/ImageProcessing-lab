import { computeOtsuThreshold } from '../../core/unit6/segmentation.ts';
import { thresholdToBinary01, type StructuringElementShape } from '../../core/unit5/morphology.ts';
import type { ParameterSpec, ParamValue } from '../types.ts';

export const BINARY_THRESHOLD_PARAMS: readonly ParameterSpec[] = [
  {
    kind: 'select',
    key: 'binarizeMode',
    label: 'Binary threshold step',
    default: 'manual',
    options: [
      { value: 'manual', label: 'Manual threshold T' },
      { value: 'otsu', label: 'Otsu automatic threshold' },
    ],
    description: 'Explicit binarization step applied before morphology (never silent).',
  },
  {
    kind: 'number',
    key: 'threshold',
    label: 'Manual threshold T',
    default: 128,
    min: 0,
    max: 255,
    step: 1,
    description: 'Pixels ≥ T become white foreground (1); pixels < T become black background (0).',
  },
  {
    kind: 'boolean',
    key: 'invert',
    label: 'Invert foreground (dark objects)',
    default: false,
    description: 'Check when objects are dark ink on a bright page.',
  },
];

export const SE_PARAMS: readonly ParameterSpec[] = [
  {
    kind: 'select',
    key: 'seShape',
    label: 'Structuring element (SE)',
    default: 'square',
    options: [
      { value: 'square', label: 'Square' },
      { value: 'cross', label: 'Cross (4-connected)' },
      { value: 'diamond', label: 'Diamond' },
      { value: 'disk', label: 'Disk' },
      { value: 'line-h', label: 'Horizontal line' },
      { value: 'line-v', label: 'Vertical line' },
    ],
    description: 'Probe shape defining the local morphological neighbourhood.',
  },
  {
    kind: 'select',
    key: 'seSize',
    label: 'SE size',
    default: '3',
    options: [
      { value: '3', label: '3 × 3' },
      { value: '5', label: '5 × 5' },
      { value: '7', label: '7 × 7' },
      { value: '9', label: '9 × 9' },
    ],
    description: 'Odd side length of the structuring element.',
  },
];

export function resolveBinaryInput(
  plane: ArrayLike<number>,
  params: Record<string, ParamValue>,
): { binary: Uint8Array; thresholdUsed: number; modeLabel: string } {
  const invert = Boolean(params.invert);
  if (params.binarizeMode === 'otsu') {
    const otsu = computeOtsuThreshold(plane);
    return {
      binary: thresholdToBinary01(plane, otsu.threshold, invert),
      thresholdUsed: otsu.threshold,
      modeLabel: `Otsu (T=${otsu.threshold}${invert ? ', inv' : ''})`,
    };
  }
  const t = Number(params.threshold ?? 128);
  return {
    binary: thresholdToBinary01(plane, t, invert),
    thresholdUsed: t,
    modeLabel: `Manual (T=${t}${invert ? ', inv' : ''})`,
  };
}

export function resolveSeShape(val: ParamValue | undefined): StructuringElementShape {
  if (
    val === 'cross' ||
    val === 'diamond' ||
    val === 'disk' ||
    val === 'line-h' ||
    val === 'line-v'
  ) {
    return val;
  }
  return 'square';
}
