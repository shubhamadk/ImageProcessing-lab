import { loadUnitMethods } from '../methods/registry.ts';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

const cancelledJobs = new Set<number>();

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'cancel') {
    cancelledJobs.add(msg.jobId);
    return;
  }

  const start = performance.now();

  try {
    const unitMethods = await loadUnitMethods(msg.unit);
    if (cancelledJobs.has(msg.jobId)) {
      cancelledJobs.delete(msg.jobId);
      const cancelled: WorkerResponse = { type: 'cancelled', jobId: msg.jobId };
      self.postMessage(cancelled);
      return;
    }

    const method = unitMethods.find((m) => m.id === msg.methodId);
    if (!method) {
      throw new Error(`Method "${msg.methodId}" is not available in Unit ${msg.unit}.`);
    }

    const result = method.process(
      msg.input,
      msg.width,
      msg.height,
      msg.channels,
      msg.params,
      {
        borderMode: msg.borderMode,
        colorMode: msg.colorMode,
        binaryThreshold: msg.binaryThreshold,
      },
    );

    if (cancelledJobs.has(msg.jobId)) {
      cancelledJobs.delete(msg.jobId);
      const cancelled: WorkerResponse = { type: 'cancelled', jobId: msg.jobId };
      self.postMessage(cancelled);
      return;
    }

    const response: WorkerResponse = {
      type: 'result',
      jobId: msg.jobId,
      output: result.output,
      width: result.width,
      height: result.height,
      channels: result.channels,
      displayScaling: result.displayScaling,
      durationMs: Math.round(performance.now() - start),
      metadata: result.metadata,
    };

    self.postMessage(response, { transfer: [result.output.buffer] });
  } catch (err) {
    const response: WorkerResponse = {
      type: 'error',
      jobId: msg.jobId,
      message: err instanceof Error ? err.message : 'Processing failed in worker.',
    };
    self.postMessage(response);
  }
};
