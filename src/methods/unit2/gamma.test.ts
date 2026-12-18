import { describe, expect, it } from 'vitest';
import { run } from './gamma';

const ctx = { border: 'reflect101' as const, levels: 256 };
const go = (v: number[], gamma: number, c = 1) => Array.from(run(Float32Array.from(v), v.length, 1, { gamma, c }, ctx).image);

describe('gamma', () => {
  it('gamma = 1 and c = 1 is the identity', () => {
    const r = go([0, 10, 128, 255], 1);
    [0, 10, 128, 255].forEach((v, i) => expect(r[i]).toBeCloseTo(v, 3));
  });
  it('keeps black and white fixed for any gamma', () => {
    const r = go([0, 255], 3.3);
    expect(r[0]).toBe(0);
    expect(r[1]).toBeCloseTo(255, 3);
  });
  it('matches hand calculations', () => {
    // 51/255 = 0.2, and 0.2² = 0.04, so 255 × 0.04 = 10.2
    expect(go([51], 2)[0]).toBeCloseTo(10.2, 3);
    // 63.75/255 = 0.25, and √0.25 = 0.5, so 255 × 0.5 = 127.5
    expect(go([63.75], 0.5)[0]).toBeCloseTo(127.5, 3);
  });
  it('c scales the output and is not clipped before display', () => {
    expect(go([255], 1, 1.5)[0]).toBeCloseTo(382.5, 3);
  });
});
