import type { BorderMode } from '../core/image';
import type { DisplayMode } from '../core/display';
import type { TraceFn } from '../core/trace';

export type { PixelTrace, TraceFn } from '../core/trace';

export type Unit = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type InputKind = 'gray' | 'binary' | 'color';

export type ParamValue = number | string | boolean;
export type Params = Record<string, ParamValue>;

export interface Param {
  key: string;
  label: string;
  /** Plain explanation shown under the control. */
  explain: string;
  kind: 'number' | 'int' | 'select' | 'bool' | 'grid';
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
  /** Grid parameters: the grid is gridSize × gridSize and its value is a string such as "010111010" (1 object, 0 background, x don't care). */
  gridSize?: number;
  /** Grid parameters: 2 states (1, 0) or 3 states (1, 0, x). */
  gridStates?: 2 | 3;
  default: ParamValue;
  /** The control is disabled unless the other setting has this value. */
  enabledWhen?: { key: string; equals: ParamValue };
}

export interface MethodResult {
  /** Float result. Clipping happens only when it is drawn. */
  image: Float32Array;
  width: number;
  height: number;
  /** How the values are scaled for display. The interface states this. */
  display: DisplayMode;
  kind: 'gray' | 'binary';
  extras?: Record<string, unknown>;
}

export interface RunContext {
  border: BorderMode;
  /** Number of gray levels L. 256 for ordinary 8-bit images; matrix mode can lower it. */
  levels: number;
}

/** Pure function: no DOM, no React. Cancelling a running job terminates its worker, so no abort checks are needed here. */
export type RunFn = (input: Float32Array, width: number, height: number, params: Params, ctx: RunContext) => MethodResult;

export interface MethodMeta {
  id: string;
  name: string;
  /** One line for gallery labels. */
  summary: string;
  unit: Unit;
  family: string;
  input: InputKind;
  /** Set for neighbourhood operations; the interface then shows the border option and names the operation. */
  operation?: 'point' | 'correlation' | 'convolution' | 'order-statistic' | 'nonlinear' | 'frequency';
  params: Param[];
  /** True for filters offered in the noise playground. */
  restoration?: boolean;
  /** KaTeX source. */
  formula?: string;
  /** What the formula's symbols mean, one short line each. */
  symbols?: string[];
  effects: { noise: string; detail: string; edges: string };
  whenToUse: string;
  sideEffects: string;
  python: string;
  /** Id of the theory page, e.g. "unit2/negative". */
  theoryId: string;
}

/** Each method file exports `meta` and `run`. The registry loads `meta` eagerly and `run` on demand. */
export interface MethodModule {
  meta: MethodMeta;
  run: RunFn;
  trace?: TraceFn;
}

export function defaultParams(meta: MethodMeta): Params {
  return Object.fromEntries(meta.params.map((p) => [p.key, p.default]));
}
