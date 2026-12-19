import type { BorderMode, ColorMode } from '../core/types.ts';
import type { DisplayScaling, ParamValue, UnitId } from '../methods/types.ts';

export interface WorkerProcessRequest {
  readonly type: 'process';
  readonly jobId: number;
  readonly methodId: string;
  readonly unit: UnitId;
  readonly input: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 4;
  readonly params: Record<string, ParamValue>;
  readonly borderMode: BorderMode;
  readonly colorMode: ColorMode;
  readonly binaryThreshold?: number;
}

export interface WorkerCancelRequest {
  readonly type: 'cancel';
  readonly jobId: number;
}

export type WorkerRequest = WorkerProcessRequest | WorkerCancelRequest;

export interface WorkerSuccessResponse {
  readonly type: 'result';
  readonly jobId: number;
  readonly output: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 4;
  readonly displayScaling: DisplayScaling;
  readonly durationMs: number;
  readonly metadata?: Record<string, string | number>;
}

export interface WorkerCancelledResponse {
  readonly type: 'cancelled';
  readonly jobId: number;
}

export interface WorkerErrorResponse {
  readonly type: 'error';
  readonly jobId: number;
  readonly message: string;
}

export type WorkerResponse =
  | WorkerSuccessResponse
  | WorkerCancelledResponse
  | WorkerErrorResponse;
