import { beforeAll, describe, expect, it } from 'vitest';

type Handler = (event: { data: unknown }) => Promise<void>;
const sent: { message: any }[] = [];
let handler: Handler;

beforeAll(async () => {
  // Stand in for the worker global scope, then load the real worker module.
  (globalThis as any).self = {
    onmessage: null,
    postMessage: (message: unknown) => sent.push({ message }),
  };
  await import('./process.worker');
  handler = (globalThis as any).self.onmessage;
});

describe('process worker', () => {
  it('runs a registered method and replies with the job id and result', async () => {
    sent.length = 0;
    await handler({
      data: {
        jobId: 7,
        request: { methodId: 'negative', width: 2, height: 1, data: Float32Array.from([10, 250]), params: {}, border: 'reflect101', levels: 256 },
      },
    });
    const reply = sent[0].message;
    expect(reply.jobId).toBe(7);
    expect(reply.ok).toBe(true);
    expect(Array.from(reply.result.image)).toEqual([245, 5]);
  });

  it('reports an unknown method as an error instead of crashing', async () => {
    sent.length = 0;
    await handler({ data: { jobId: 8, request: { methodId: 'nope', width: 1, height: 1, data: new Float32Array(1), params: {}, border: 'zero', levels: 256 } } });
    expect(sent[0].message).toMatchObject({ jobId: 8, ok: false });
    expect(sent[0].message.error).toMatch(/Unknown method/);
  });
});

describe('process worker: inspector traces and metrics', () => {
  it('returns the arithmetic for one pixel', async () => {
    sent.length = 0;
    await handler({
      data: {
        jobId: 9,
        request: { kind: 'trace', methodId: 'negative', width: 2, height: 1, data: Float32Array.from([10, 250]), x: 1, y: 0, params: {}, border: 'reflect101', levels: 256 },
      },
    });
    const r = sent[0].message;
    expect(r.ok).toBe(true);
    expect(r.result.raw).toBe(5);
    expect(r.result.steps[0]).toContain('250');
  });
  it('replies null for a method that has no trace', async () => {
    sent.length = 0;
    await handler({ data: { jobId: 10, request: { kind: 'trace', methodId: 'no-such', width: 1, height: 1, data: new Float32Array(1), x: 0, y: 0, params: {}, border: 'zero', levels: 256 } } });
    expect(sent[0].message).toMatchObject({ jobId: 10, ok: true, result: null });
  });
  it('computes MSE, PSNR and SSIM', async () => {
    sent.length = 0;
    const a = Float32Array.from({ length: 144 }, (_, i) => (i * 7) % 256);
    await handler({ data: { jobId: 11, request: { kind: 'metrics', width: 12, height: 12, reference: a, test: a } } });
    expect(sent[0].message.result).toMatchObject({ mse: 0, psnr: Infinity });
    expect(sent[0].message.result.ssim).toBeCloseTo(1, 8);
  });
});
