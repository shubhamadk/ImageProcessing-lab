import { describe, expect, it } from 'vitest';
import { applySpatialKernel } from '../src/core/unit2/spatial.ts';
import {
  applyAdaptiveThreshold,
  applyCannyEdgeDetector,
  applyRegionGrowing,
  applySplitAndMerge,
  buildLoGKernel,
  buildPointDetectionKernel,
  computeIterativeGlobalThreshold,
  computeOtsuThreshold,
} from '../src/core/unit6/segmentation.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

describe('Unit 6: Segmentation algorithms on hand-checked data', () => {
  it('computes exact point detection response on uniform patch with bright center', () => {
    const patch = new Float64Array([
      50, 50, 50,
      50, 200, 50,
      50, 50, 50,
    ]);
    const resp = applySpatialKernel(patch, 3, 3, buildPointDetectionKernel(), 'replicate', 'correlation');
    expect(resp[4]).toBeCloseTo(1200, 8);
  });

  it('normalizes LoG kernel weights to zero mean', () => {
    const logK = buildLoGKernel(5, 1.0);
    const sum = logK.weights.reduce((a, b) => a + b, 0);
    expect(Math.abs(sum)).toBeLessThan(1e-10);
  });

  it('computes exact iterative global and Otsu threshold on bimodal image', () => {
    const bimodal = new Float64Array(100);
    for (let i = 0; i < 50; i++) bimodal[i] = 40;
    for (let i = 50; i < 100; i++) bimodal[i] = 200;

    const iter = computeIterativeGlobalThreshold(bimodal, 0.5);
    expect(iter.threshold).toBe(120);

    const otsu = computeOtsuThreshold(bimodal);
    expect(otsu.betweenClassVariance).toBeCloseTo(6400, 5);
    expect(otsu.separabilityEta).toBeCloseTo(1, 5);
  });

  it('runs adaptive threshold, region growing, split-and-merge, and Canny cleanly', async () => {
    const w = 16;
    const h = 16;
    const img = new Float64Array(w * h).fill(30);
    for (let y = 4; y < 12; y++) {
      for (let x = 4; x < 12; x++) img[y * w + x] = 220;
    }

    const adap = applyAdaptiveThreshold(img, w, h, 7, 5);
    expect(adap[8 * w + 8]).toBe(255);

    const rg = applyRegionGrowing(img, w, h, 8, 8, 10, 8);
    expect(rg.regionPixels).toBe(64); // exact 8x8 white square

    const sm = applySplitAndMerge(img, w, h, 10, 4);
    expect(sm.leafCount).toBeGreaterThan(1);

    const canny = applyCannyEdgeDetector(img, w, h, 1.0, 40, 100, 'reflect101');
    expect(canny.edgePixels).toBeGreaterThan(0);

    const methods = await loadUnitMethods(6);
    expect(methods).toHaveLength(10);
  });
});
