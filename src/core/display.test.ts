import { describe, expect, it } from 'vitest';
import { absDifference, toBytes } from './display';

const f = (...v: number[]) => Float32Array.from(v);

describe('toBytes', () => {
  it('clip rounds and clamps', () => {
    expect(Array.from(toBytes(f(-5, 0, 12.4, 12.6, 255, 300), 'clip'))).toEqual([0, 0, 12, 13, 255, 255]);
  });
  it('minmax stretches to the full range', () => {
    expect(Array.from(toBytes(f(10, 20, 30), 'minmax'))).toEqual([0, 128, 255]);
  });
  it('minmax of a constant image is black, not NaN', () => {
    expect(Array.from(toBytes(f(7, 7), 'minmax'))).toEqual([0, 0]);
  });
  it('abs-minmax scales by the largest magnitude', () => {
    expect(Array.from(toBytes(f(-10, 5, 0), 'abs-minmax'))).toEqual([255, 128, 0]);
  });
  it('signed-gray puts zero at mid grey', () => {
    expect(Array.from(toBytes(f(-4, 0, 4), 'signed-gray'))).toEqual([1, 128, 255]);
    expect(Array.from(toBytes(f(0, 0), 'signed-gray'))).toEqual([128, 128]);
  });
});

describe('absDifference', () => {
  it('is |a - b|', () => {
    expect(Array.from(absDifference(f(1, 5, 9), f(4, 5, 2)))).toEqual([3, 0, 7]);
  });
});
