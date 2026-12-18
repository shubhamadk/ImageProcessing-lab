import type { BorderMode } from '../core/image';
import type { PixelTrace } from '../core/trace';
import type { MethodResult, Params } from '../methods/types';

export interface ProcessRequest {
  kind?: 'process';
  methodId: string;
  width: number;
  height: number;
  data: Float32Array;
  params: Params;
  border: BorderMode;
  levels: number;
}

export type ProcessResponse = MethodResult;

/** Error measures of a result against a clean reference. */
export interface MetricsRequest {
  kind: 'metrics';
  width: number;
  height: number;
  reference: Float32Array;
  test: Float32Array;
}

export interface MetricsResponse {
  mse: number;
  psnr: number;
  ssim: number;
}

/** Step-by-step arithmetic for one output pixel. */
export interface TraceRequest {
  kind: 'trace';
  methodId: string;
  width: number;
  height: number;
  data: Float32Array;
  x: number;
  y: number;
  params: Params;
  border: BorderMode;
  levels: number;
}

/** null when the method has no step-by-step trace. */
export type TraceResponse = PixelTrace | null;
