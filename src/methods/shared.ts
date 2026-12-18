import type { PixelTrace } from '../core/trace';
import { roundClipStep } from '../core/trace';
import type { Param, RunContext } from './types';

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
