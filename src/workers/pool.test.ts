import { describe, expect, it } from 'vitest';
import { JobCancelled, WorkerPool, type WorkerLike } from './pool';

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  posted: { jobId: number; request: unknown }[] = [];
  terminated = false;
  postMessage(message: unknown) {
    this.posted.push(message as { jobId: number; request: unknown });
  }
  terminate() {
    this.terminated = true;
  }
  reply(data: unknown) {
    this.onmessage?.({ data });
  }
}

function makePool(size = 1) {
  const workers: FakeWorker[] = [];
  const pool = new WorkerPool(() => {
    const w = new FakeWorker();
    workers.push(w);
    return w;
  }, size);
  return { pool, workers };
}

describe('WorkerPool', () => {
  it('resolves a job with the worker result', async () => {
    const { pool, workers } = makePool();
    const p = pool.run<number>('a', { n: 1 });
    workers[0].reply({ jobId: workers[0].posted[0].jobId, ok: true, result: 42 });
    await expect(p).resolves.toBe(42);
  });

  it('rejects with the worker error message', async () => {
    const { pool, workers } = makePool();
    const p = pool.run('a', {});
    workers[0].reply({ jobId: workers[0].posted[0].jobId, ok: false, error: 'boom' });
    await expect(p).rejects.toThrow('boom');
  });

  it('cancels a running job with the same key by replacing its worker, and a late reply never wins', async () => {
    const { pool, workers } = makePool();
    const old = pool.run('detail', { v: 1 });
    const oldWorker = workers[0];
    const oldId = oldWorker.posted[0].jobId;
    const fresh = pool.run('detail', { v: 2 });
    await expect(old).rejects.toBeInstanceOf(JobCancelled);
    expect(oldWorker.terminated).toBe(true);
    expect(workers).toHaveLength(2);
    // a stale reply from the terminated worker is ignored
    oldWorker.reply({ jobId: oldId, ok: true, result: 'stale' });
    const newWorker = workers[1];
    expect(newWorker.posted).toHaveLength(1);
    newWorker.reply({ jobId: newWorker.posted[0].jobId, ok: true, result: 'fresh' });
    await expect(fresh).resolves.toBe('fresh');
  });

  it('drops a queued job when a newer one with the same key arrives, and keeps other keys', async () => {
    const { pool, workers } = makePool(1);
    const first = pool.run('x', { n: 1 });
    const queuedA = pool.run('a', { n: 2 });
    const queuedB = pool.run('b', { n: 3 });
    const queuedA2 = pool.run('a', { n: 4 });
    await expect(queuedA).rejects.toBeInstanceOf(JobCancelled);
    const w = workers[0];
    w.reply({ jobId: w.posted[0].jobId, ok: true, result: 'x' });
    await first;
    expect(w.posted[1].request).toEqual({ n: 3 }); // queue order is kept for the remaining jobs
    w.reply({ jobId: w.posted[1].jobId, ok: true, result: 'b' });
    await expect(queuedB).resolves.toBe('b');
    expect(w.posted[2].request).toEqual({ n: 4 });
    w.reply({ jobId: w.posted[2].jobId, ok: true, result: 'a2' });
    await expect(queuedA2).resolves.toBe('a2');
  });

  it('runs jobs in parallel on several workers', () => {
    const { pool, workers } = makePool(2);
    void pool.run('a', 1).catch(() => {});
    void pool.run('b', 2).catch(() => {});
    expect(workers[0].posted).toHaveLength(1);
    expect(workers[1].posted).toHaveLength(1);
  });

  it('replaces a crashed worker and rejects its job', async () => {
    const { pool, workers } = makePool();
    const p = pool.run('a', {});
    workers[0].onerror?.({ message: 'crash' });
    await expect(p).rejects.toThrow('crash');
    expect(workers).toHaveLength(2);
  });

  it('cancel(key) rejects and dispose stops everything', async () => {
    const { pool } = makePool();
    const p = pool.run('a', {});
    pool.cancel('a');
    await expect(p).rejects.toBeInstanceOf(JobCancelled);
    pool.dispose();
    await expect(pool.run('a', {})).rejects.toThrow(/disposed/);
  });
});
