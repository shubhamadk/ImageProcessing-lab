import { WorkerPool, type WorkerLike } from './pool';
import type { MetricsRequest, MetricsResponse, ProcessRequest, ProcessResponse, TraceRequest, TraceResponse } from './protocol';

let pool: WorkerPool | null = null;

function getPool(): WorkerPool {
  if (!pool) {
    const size = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    pool = new WorkerPool(
      () => new Worker(new URL('./process.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike,
      size,
    );
  }
  return pool;
}

/** Run a method off the main thread. A newer call with the same key cancels the older one. */
export function processImage(key: string, request: ProcessRequest): Promise<ProcessResponse> {
  return getPool().run<ProcessResponse>(key, request);
}

export function cancelProcessing(key: string): void {
  pool?.cancel(key);
}

/** MSE, PSNR and SSIM of `test` against `reference`. */
export function computeMetrics(key: string, request: Omit<MetricsRequest, 'kind'>): Promise<MetricsResponse> {
  return getPool().run<MetricsResponse>(key, { kind: 'metrics', ...request });
}

/** Arithmetic for one pixel of a method, computed in the worker so method code never loads on the main thread. */
export function computeTrace(key: string, request: Omit<TraceRequest, 'kind'>): Promise<TraceResponse> {
  return getPool().run<TraceResponse>(key, { kind: 'trace', ...request });
}
