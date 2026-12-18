import type { PixelTrace } from '../core/trace';
import { roundClipStep } from '../core/trace';
import { maskFromString, structuringElement, type Mask, type SEShape } from '../core/morphology';
import type { Param, Params, RunContext } from './types';

export const peakOf = (ctx: RunContext): number => ctx.levels - 1;

/** Window sizes must be odd; an even entry is nudged up by one. */
export const oddSize = (v: unknown): number => {
  const n = Math.round(Number(v));
  return n % 2 === 0 ? n + 1 : n;
};

export const sizeParam = (def: number, explain: string, max = 15, label = 'Window size'): Param => ({
  key: 'size',
  label,
  explain,
  kind: 'int',
  min: 3,
  max,
  step: 2,
  default: def,
});

/** Trace for point operations: the input is a single value, so the steps are just the formula. */
export function pointTrace(x: number, y: number, input: number, steps: string[], raw: number, peak: number): PixelTrace {
  return { x, y, input, steps: [...steps, roundClipStep(raw, peak)], raw };
}

export const at = (src: Float32Array, w: number, x: number, y: number): number => src[y * w + x];

export const seedParam: Param = {
  key: 'seed',
  label: 'Random seed',
  explain: 'The same seed always gives the same noise, so results can be compared and repeated.',
  kind: 'int',
  min: 1,
  max: 9999,
  step: 1,
  default: 1,
};

/** Settings that choose a structuring element: a shape, an odd size, or a custom 3 × 3 grid. */
export const seParams = (defaultShape: SEShape | 'custom' = 'square', defaultSize = 3): Param[] => [
  {
    key: 'shape', label: 'Structuring element', kind: 'select', default: defaultShape,
    explain: 'The small shape that is slid over the image. Its centre is the origin. Square is the full block, cross is the plus shape, disk is round, and a line looks in one direction only.',
    options: [
      { value: 'square', label: 'Square' }, { value: 'cross', label: 'Cross (plus)' }, { value: 'disk', label: 'Disk' },
      { value: 'hline', label: 'Horizontal line' }, { value: 'vline', label: 'Vertical line' }, { value: 'custom', label: 'Custom 3 × 3' },
    ],
  },
  { key: 'size', label: 'Element size', explain: 'Side of the element in pixels (odd). Ignored for the custom 3 × 3 element.', kind: 'int', min: 3, max: 15, step: 2, default: defaultSize, enabledWhen: undefined },
  { key: 'custom', label: 'Custom element', explain: 'Click a cell to switch it between part of the element (1) and not (0). The middle cell is the origin.', kind: 'grid', gridSize: 3, gridStates: 2, default: '010111010', enabledWhen: { key: 'shape', equals: 'custom' } },
];

export function seOf(p: Params): Mask {
  if (p.shape === 'custom') return maskFromString(String(p.custom ?? '111111111'), 3);
  return structuringElement((p.shape as SEShape) ?? 'square', oddSize(p.size));
}

export const peakByte = 255;
