import { describe, expect, it } from 'vitest';
import { run } from './negative';

const ctx = { border: 'reflect101' as const, levels: 256 };

describe('negative', () => {
  it('maps r to 255 - r (hand-checked)', () => {
    const out = run(Float32Array.from([0, 255, 100, 70]), 2, 2, {}, ctx);
    expect(Array.from(out.image)).toEqual([255, 0, 155, 185]);
  });
  it('applying it twice returns the input', () => {
    const input = Float32Array.from([3, 17, 128.5, 250]);
    const twice = run(run(input, 4, 1, {}, ctx).image, 4, 1, {}, ctx);
    expect(Array.from(twice.image)).toEqual(Array.from(input));
  });
  it('keeps float precision and does not clip', () => {
    expect(run(Float32Array.from([12.5]), 1, 1, {}, ctx).image[0]).toBe(242.5);
    expect(run(Float32Array.from([-10]), 1, 1, {}, ctx).image[0]).toBe(265);
  });
});
