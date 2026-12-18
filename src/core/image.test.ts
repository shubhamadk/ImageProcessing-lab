import { describe, expect, it } from 'vitest';
import { fromRows, reflect101, resolveIndex, rgbaToGray, samplePixel, toRows } from './image';

describe('reflect101', () => {
  it('reflects without repeating the edge pixel (n = 5)', () => {
    expect([-1, -2, -3, -4].map((i) => reflect101(i, 5))).toEqual([1, 2, 3, 4]);
    expect([5, 6, 7, 8].map((i) => reflect101(i, 5))).toEqual([3, 2, 1, 0]);
  });
  it('leaves inside indices alone and handles tiny sizes', () => {
    expect([0, 1, 2].map((i) => reflect101(i, 3))).toEqual([0, 1, 2]);
    expect(reflect101(-1, 1)).toBe(0);
    expect(reflect101(-1, 2)).toBe(1);
    expect(reflect101(2, 2)).toBe(0);
  });
  it('keeps reflecting far outside the image', () => {
    expect(reflect101(-9, 5)).toBe(reflect101(-1, 5)); // period is 8
  });
});

describe('border modes', () => {
  const img = fromRows([
    [1, 2, 3],
    [4, 5, 6],
  ]);
  it('resolves indices per mode', () => {
    expect(resolveIndex(-1, 3, 'replicate')).toBe(0);
    expect(resolveIndex(3, 3, 'replicate')).toBe(2);
    expect(resolveIndex(-1, 3, 'zero')).toBe(-1);
    expect(resolveIndex(-1, 3, 'reflect101')).toBe(1);
  });
  it('samples pixels with the border rule', () => {
    expect(samplePixel(img, -1, 0, 'reflect101')).toBe(2);
    expect(samplePixel(img, -1, 0, 'replicate')).toBe(1);
    expect(samplePixel(img, -1, 0, 'zero')).toBe(0);
    expect(samplePixel(img, 3, 2, 'reflect101')).toBe(2); // x -> 1, y -> 0
  });
});

describe('rgbaToGray', () => {
  it('uses 0.299 R + 0.587 G + 0.114 B', () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
    const g = rgbaToGray(rgba, 4, 1);
    expect(g.data[0]).toBeCloseTo(76.245, 3);
    expect(g.data[1]).toBeCloseTo(149.685, 3);
    expect(g.data[2]).toBeCloseTo(29.07, 3);
    expect(g.data[3]).toBeCloseTo(255, 3);
  });
});

describe('rows helpers', () => {
  it('round-trips and rejects ragged rows', () => {
    expect(toRows(fromRows([[1, 2], [3, 4]]))).toEqual([[1, 2], [3, 4]]);
    expect(() => fromRows([[1, 2], [3]])).toThrow();
  });
});
