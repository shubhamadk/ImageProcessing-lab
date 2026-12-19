import type { BorderMode, ColorMode } from '../core/types.ts';

export type UnitId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type FamilyId =
  | 'fundamentals'
  | 'intensity-transforms'
  | 'histogram-processing'
  | 'spatial-smoothing'
  | 'spatial-sharpening'
  | 'geometric'
  | 'frequency-transforms'
  | 'frequency-filtering'
  | 'noise-restoration'
  | 'compression'
  | 'morphology'
  | 'edge-detection'
  | 'thresholding-region'
  | 'representation-description';

export type InputType = 'grayscale' | 'binary' | 'color';
export type KernelOperation = 'correlation' | 'convolution';
export type DisplayScaling = 'clip' | 'abs-scale' | 'shift-scale' | 'min-max';
export type ParamValue = number | string | boolean;

export type ParameterSpec =
  | {
      readonly kind: 'number';
      readonly key: string;
      readonly label: string;
      readonly min: number;
      readonly max: number;
      readonly step: number;
      readonly default: number;
      readonly unit?: string;
      readonly description: string;
    }
  | {
      readonly kind: 'select';
      readonly key: string;
      readonly label: string;
      readonly options: ReadonlyArray<{ readonly value: string; readonly label: string }>;
      readonly default: string;
      readonly description: string;
    }
  | {
      readonly kind: 'boolean';
      readonly key: string;
      readonly label: string;
      readonly default: boolean;
      readonly description: string;
    };

export interface KernelSpec {
  readonly label: string;
  readonly operation: KernelOperation;
  readonly values: (params: Record<string, ParamValue>) => {
    readonly rows: number;
    readonly cols: number;
    readonly weights: number[];
    readonly divisor?: number;
  };
}

export interface ProcessContext {
  readonly borderMode: BorderMode;
  readonly colorMode: ColorMode;
  readonly binaryThreshold?: number;
  readonly reference?: Float64Array;
}

export interface ProcessResult {
  readonly output: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 4;
  readonly raw?: Float64Array;
  readonly displayScaling: DisplayScaling;
  readonly metadata?: Record<string, string | number>;
}

export interface MethodDefinition {
  readonly id: string;
  readonly name: string;
  readonly unit: UnitId;
  readonly family: FamilyId;
  readonly inputType: InputType;
  readonly supportsColorLuminance?: boolean;
  readonly usesBorderHandling?: boolean;
  readonly parameters: readonly ParameterSpec[];
  readonly process: (
    input: Uint8ClampedArray,
    width: number,
    height: number,
    channels: 1 | 4,
    params: Record<string, ParamValue>,
    context: ProcessContext,
  ) => ProcessResult;
  readonly formula?: {
    readonly latex: string;
    readonly symbols: ReadonlyArray<{ readonly symbol: string; readonly meaning: string }>;
  };
  readonly kernel?: KernelSpec;
  readonly effects: {
    readonly summary: string;
    readonly noise: string;
    readonly detail: string;
    readonly edges: string;
  };
  readonly whenToUse: string;
  readonly sideEffects: string;
  readonly pythonEquivalent: string;
  readonly theoryId: string;
}

export interface UnitMeta {
  readonly id: UnitId;
  readonly title: string;
  readonly shortTitle: string;
  readonly description: string;
  readonly families: readonly FamilyId[];
}

export interface FamilyMeta {
  readonly id: FamilyId;
  readonly unit: UnitId;
  readonly label: string;
  readonly description: string;
}
