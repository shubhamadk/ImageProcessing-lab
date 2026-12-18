import { loadRun, loadTrace } from '../methods/loader';
import { mse, psnr } from '../core/stats';
import { ssim } from '../core/ssim';
import type { MetricsRequest, ProcessRequest, TraceRequest } from './protocol';

// Typed by hand so this file does not need the WebWorker lib, which clashes with the DOM lib.
const scope = self as unknown as {
  onmessage: ((event: { data: { jobId: number; request: ProcessRequest | MetricsRequest | TraceRequest } }) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = async (event) => {
  const { jobId, request } = event.data;
  try {
    if (request.kind === 'metrics') {
      const { reference, test, width, height } = request;
      scope.postMessage({ jobId, ok: true, result: { mse: mse(reference, test), psnr: psnr(reference, test), ssim: ssim(reference, test, width, height) } });
      return;
    }
    if (request.kind === 'trace') {
      const fn = await loadTrace(request.methodId);
      const result = fn ? fn(request.data, request.width, request.height, request.x, request.y, request.params, { border: request.border, levels: request.levels }) : null;
      scope.postMessage({ jobId, ok: true, result });
      return;
    }
    const run = await loadRun(request.methodId);
    const result = run(request.data, request.width, request.height, request.params, { border: request.border, levels: request.levels });
    scope.postMessage({ jobId, ok: true, result }, [result.image.buffer as ArrayBuffer]);
  } catch (error) {
    scope.postMessage({ jobId, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
