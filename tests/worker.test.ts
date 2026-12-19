import { describe, expect, it } from 'vitest';
import { JobCancelledError, ProcessorWorkerClient } from '../src/workers/client.ts';

describe('ProcessorWorkerClient', () => {
  it('cancels an active channel job when superseded', async () => {
    const client = new ProcessorWorkerClient();
    const input = new Uint8ClampedArray([10, 20, 30, 40]);

    const first = client.runJob(
      {
        methodId: 'nonexistent',
        unit: 2,
        input,
        width: 2,
        height: 2,
        channels: 1,
        params: {},
        borderMode: 'reflect101',
        colorMode: 'grayscale',
      },
      'detail',
    );

    const second = client.runJob(
      {
        methodId: 'nonexistent',
        unit: 2,
        input,
        width: 2,
        height: 2,
        channels: 1,
        params: {},
        borderMode: 'reflect101',
        colorMode: 'grayscale',
      },
      'detail',
    );

    const [res1, res2] = await Promise.allSettled([first, second]);
    expect(res1.status).toBe('rejected');
    if (res1.status === 'rejected') {
      expect(res1.reason).toBeInstanceOf(JobCancelledError);
    }
    expect(res2.status).toBe('rejected');
    if (res2.status === 'rejected') {
      expect((res2.reason as Error).message).toMatch(/not available/);
    }
    client.dispose();
  });
});
