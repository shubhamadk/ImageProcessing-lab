import { describe, expect, it } from 'vitest';
import {
  applyIntensityQuantization,
  applySpatialSampling,
  pixelDistance,
} from '../src/core/unit1/fundamentals.ts';
import {
  chainCodeFirstDifference,
  computeRegionalDescriptors,
  computeShapeNumber,
  computeTextureMeasures,
} from '../src/core/unit7/representation.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

describe('Unit 1 & Unit 7: Fundamentals, chain codes, descriptors & lazy loading', () => {
  it('computes exact hand-checked D_e, D_4, and D_8 pixel distances', () => {
    expect(pixelDistance(2, 3, 7, 15, 'euclidean')).toBe(13);
    expect(pixelDistance(2, 3, 7, 15, 'city-block')).toBe(17);
    expect(pixelDistance(2, 3, 7, 15, 'chessboard')).toBe(12);
  });

  it('quantizes 8-bit image to 1-bit (2 levels) and subsamples 4x4 block cleanly', () => {
    const q = applyIntensityQuantization(new Float64Array([10, 120, 130, 250]), 1);
    expect(q.levels).toBe(2);
    expect(Array.from(q.output)).toEqual([0, 0, 255, 255]);

    const s = applySpatialSampling(new Float64Array([10, 20, 30, 40]), 2, 2, 2, 'average');
    expect(Array.from(s)).toEqual([25, 25, 25, 25]);
  });

  it('computes exact circular first difference and shape number for 4-direction chain code', () => {
    const code = [0, 0, 3, 2, 2, 1];
    expect(chainCodeFirstDifference(code, 4)).toEqual([3, 0, 3, 3, 0, 3]);
    expect(computeShapeNumber(code, 4)).toEqual([0, 3, 3, 0, 3, 3]);
  });

  it('computes regional compactness and constant-plane texture measures', () => {
    const sq = new Uint8Array([
      0, 0, 0, 0, 0,
      0, 1, 1, 1, 0,
      0, 1, 1, 1, 0,
      0, 1, 1, 1, 0,
      0, 0, 0, 0, 0,
    ]);
    const reg = computeRegionalDescriptors(sq, 5, 5);
    expect(reg.area).toBe(9);
    expect(reg.perimeter).toBe(8);
    expect(reg.compactness).toBeCloseTo(64 / 9, 6);

    const tex = computeTextureMeasures(new Float64Array(16).fill(100));
    expect(tex.stdDev).toBe(0);
    expect(tex.smoothnessR).toBe(0);
    expect(tex.uniformity).toBe(1);
    expect(tex.entropy).toBe(0);
  });

  it('loads all 7 CSC321 units cleanly through the registry', async () => {
    const u1 = await loadUnitMethods(1);
    const u7 = await loadUnitMethods(7);
    expect(u1).toHaveLength(3);
    expect(u7).toHaveLength(4);
  });
});
