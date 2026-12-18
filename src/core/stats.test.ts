import { describe, expect, it } from 'vitest';
import { histogram, histogramStats, mse, psnr } from './stats';

describe('histogram', () => {
  it('counts levels and clips out-of-range values', () => {
    const h = histogram([0, 0, 1, 3, 3, 3, -4, 9], 4);
    expect(Array.from(h)).toEqual([3, 1, 0, 4]);
  });
  it('stats from a histogram match the direct calculation', () => {
    const values = [2, 4, 4, 4, 5, 5, 7, 9];
    const { mean, std } = histogramStats(histogram(values, 16));
    expect(mean).toBeCloseTo(5, 10);
    expect(std).toBeCloseTo(2, 10);
  });
});

describe('mse and psnr', () => {
  it('mse of a constant offset of 10 is 100', () => {
    expect(mse([10, 20], [20, 30])).toBe(100);
  });
  it('psnr = 10 log10(255² / mse)', () => {
    expect(psnr([10, 20], [20, 30])).toBeCloseTo(28.1308, 3);
  });
  it('psnr of identical images is infinite', () => {
    expect(psnr([1, 2], [1, 2])).toBe(Infinity);
  });
  it('rejects different sizes', () => {
    expect(() => mse([1], [1, 2])).toThrow();
  });
});
