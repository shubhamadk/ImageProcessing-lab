/**
 * A small worker pool with cancellation.
 *
 * A job has a key (for example "detail" or "gallery:median"). Submitting a new job with the same key cancels the
 * older one. A queued job is simply dropped. A running job is cancelled by terminating its worker, because a worker
 * busy in a synchronous loop cannot read messages; a fresh worker replaces it.
 */

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: { data: any }) => void) | null;
  onerror: ((event: any) => void) | null;
}

export class JobCancelled extends Error {
  constructor() {
    super('Job cancelled');
    this.name = 'JobCancelled';
  }
}

interface Job {
  id: number;
  key: string;
  request: unknown;
  resolve: (value: any) => void;
  reject: (reason: unknown) => void;
}

interface Slot {
  worker: WorkerLike;
  job: Job | null;
}

export class WorkerPool {
  private slots: Slot[] = [];
  private queue: Job[] = [];
  private nextId = 1;
  private disposed = false;

  constructor(
    private factory: () => WorkerLike,
    size: number,
  ) {
    for (let i = 0; i < Math.max(1, size); i++) this.slots.push(this.makeSlot());
  }

  private makeSlot(): Slot {
    const slot: Slot = { worker: this.factory(), job: null };
    this.attach(slot);
    return slot;
  }

  private attach(slot: Slot): void {
    const worker = slot.worker;
    worker.onmessage = (event) => {
      const job = slot.job;
      // Ignore replies from a worker that has since been replaced, or for a job that is no longer current.
      if (slot.worker !== worker || !job || event.data?.jobId !== job.id) return;
      slot.job = null;
      if (event.data.ok) job.resolve(event.data.result);
      else job.reject(new Error(event.data.error ?? 'Processing failed'));
      this.dispatch();
    };
    worker.onerror = (event) => {
      const job = slot.job;
      if (slot.worker !== worker) return;
      slot.job = null;
      job?.reject(new Error(event?.message ?? 'The worker crashed'));
      this.replace(slot);
      this.dispatch();
    };
  }

  private replace(slot: Slot): void {
    slot.worker.onmessage = null;
    slot.worker.onerror = null;
    slot.worker.terminate();
    slot.worker = this.factory();
    this.attach(slot);
  }

  /** Run a job. The promise rejects with JobCancelled if a newer job with the same key replaces it. */
  run<TRes>(key: string, request: unknown): Promise<TRes> {
    if (this.disposed) return Promise.reject(new Error('Pool is disposed'));
    this.cancel(key);
    return new Promise<TRes>((resolve, reject) => {
      this.queue.push({ id: this.nextId++, key, request, resolve, reject });
      this.dispatch();
    });
  }

  /** Cancel the job with this key, whether it is waiting or running. */
  cancel(key: string): void {
    this.queue = this.queue.filter((job) => {
      if (job.key !== key) return true;
      job.reject(new JobCancelled());
      return false;
    });
    for (const slot of this.slots) {
      if (slot.job?.key === key) {
        const job = slot.job;
        slot.job = null;
        this.replace(slot);
        job.reject(new JobCancelled());
      }
    }
    this.dispatch();
  }

  private dispatch(): void {
    for (const slot of this.slots) {
      if (slot.job || this.queue.length === 0) continue;
      const job = this.queue.shift()!;
      slot.job = job;
      slot.worker.postMessage({ jobId: job.id, request: job.request });
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const job of this.queue) job.reject(new JobCancelled());
    this.queue = [];
    for (const slot of this.slots) {
      slot.job?.reject(new JobCancelled());
      slot.job = null;
      slot.worker.terminate();
    }
  }
}
