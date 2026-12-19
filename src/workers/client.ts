import { loadUnitMethods } from '../methods/registry.ts';
import type { WorkerProcessRequest, WorkerResponse, WorkerSuccessResponse } from './protocol.ts';

export class JobCancelledError extends Error {
  constructor(jobId: number) {
    super(`Job ${jobId} was superseded by a newer request.`);
    this.name = 'JobCancelledError';
  }
}

interface PendingJob {
  resolve: (value: WorkerSuccessResponse) => void;
  reject: (reason: Error) => void;
}

/**
 * Manages a single background image-processing Web Worker with automatic cancellation
 * of outdated jobs when sliders or parameters change rapidly.
 */
export class ProcessorWorkerClient {
  private worker: Worker | null = null;
  private nextJobId = 1;
  private pending = new Map<number, PendingJob>();
  private activeByChannel = new Map<string, number>();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') {
      return null;
    }
    if (!this.worker) {
      this.worker = new Worker(new URL('./processor.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        this.handleMessage(event.data);
      };
      this.worker.onerror = (event) => {
        for (const [id, job] of this.pending.entries()) {
          job.reject(new Error(event.message || 'Worker encountered an unexpected error.'));
          this.pending.delete(id);
        }
      };
    }
    return this.worker;
  }

  private handleMessage(msg: WorkerResponse): void {
    const pending = this.pending.get(msg.jobId);
    if (!pending) {
      return;
    }
    this.pending.delete(msg.jobId);

    if (msg.type === 'result') {
      pending.resolve(msg);
    } else if (msg.type === 'cancelled') {
      pending.reject(new JobCancelledError(msg.jobId));
    } else {
      pending.reject(new Error(msg.message));
    }
  }

  public cancelChannel(channelKey: string): void {
    const prevJobId = this.activeByChannel.get(channelKey);
    if (prevJobId === undefined) {
      return;
    }
    this.activeByChannel.delete(channelKey);
    const pending = this.pending.get(prevJobId);
    if (pending) {
      this.pending.delete(prevJobId);
      pending.reject(new JobCancelledError(prevJobId));
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'cancel', jobId: prevJobId });
    }
  }

  public async runJob(
    request: Omit<WorkerProcessRequest, 'type' | 'jobId'>,
    channelKey = 'detail',
  ): Promise<WorkerSuccessResponse> {
    this.cancelChannel(channelKey);

    const jobId = this.nextJobId++;
    this.activeByChannel.set(channelKey, jobId);

    const worker = this.ensureWorker();
    if (!worker) {
      // Fallback for non-Worker test environments
      const start = performance.now();
      const methods = await loadUnitMethods(request.unit);
      if (this.activeByChannel.get(channelKey) !== jobId) {
        throw new JobCancelledError(jobId);
      }
      const method = methods.find((m) => m.id === request.methodId);
      if (!method) {
        throw new Error(`Method "${request.methodId}" is not available in Unit ${request.unit}.`);
      }
      const res = method.process(
        request.input,
        request.width,
        request.height,
        request.channels,
        request.params,
        {
          borderMode: request.borderMode,
          colorMode: request.colorMode,
          binaryThreshold: request.binaryThreshold,
        },
      );
      if (this.activeByChannel.get(channelKey) !== jobId) {
        throw new JobCancelledError(jobId);
      }
      return {
        type: 'result',
        jobId,
        output: res.output,
        width: res.width,
        height: res.height,
        channels: res.channels,
        displayScaling: res.displayScaling,
        durationMs: Math.round(performance.now() - start),
        metadata: res.metadata,
      };
    }

    const inputCopy = new Uint8ClampedArray(request.input);
    const payload: WorkerProcessRequest = {
      ...request,
      type: 'process',
      jobId,
      input: inputCopy,
    };

    return new Promise<WorkerSuccessResponse>((resolve, reject) => {
      this.pending.set(jobId, { resolve, reject });
      worker.postMessage(payload, { transfer: [inputCopy.buffer] });
    });
  }

  public dispose(): void {
    for (const [id, job] of this.pending.entries()) {
      job.reject(new JobCancelledError(id));
    }
    this.pending.clear();
    this.activeByChannel.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const processorWorker = new ProcessorWorkerClient();
