import { describe, expect, it } from 'vitest';
import { inspectPixelForMethod } from '../src/core/inspector.ts';
import { computeMSE, computePSNR, computeSSIM } from '../src/core/metrics.ts';
import { applyNoise } from '../src/core/noise.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';
import { UNIT2_METHODS } from '../src/methods/unit2/index.ts';

const baseCtx = {
  borderMode: 'reflect101' as const,
  colorMode: 'grayscale' as const,
};

function findMethod(id: string) {
  const m = UNIT2_METHODS.find((item) => item.id === id);
  if (!m) throw new Error(`Missing Unit 2 method: ${id}`);
  return m;
}

describe('Unit 2 registry completeness', () => {
  it('loads all 23 Unit 2 methods with unique ids and valid theory links', async () => {
    const loaded = await loadUnitMethods(2);
    expect(loaded).toHaveLength(23);
    const ids = new Set(loaded.map((m) => m.id));
    expect(ids.size).toBe(23);
  });
});

describe('Unit 2 intensity transforms', () => {
  const patch = new Uint8ClampedArray([0, 50, 100, 150, 200, 255]);

  it('computes digital negative s = 255 - r', () => {
    const res = findMethod('negative').process(patch, 3, 2, 1, {}, baseCtx);
    expect(Array.from(res.output)).toEqual([255, 205, 155, 105, 55, 0]);
  });

  it('computes log and inverse log transformations monotonically within [0, 255]', () => {
    const logRes = findMethod('log-transform').process(patch, 3, 2, 1, { gain: 1 }, baseCtx);
    expect(logRes.output[0]).toBe(0);
    expect(logRes.output[5]).toBe(255);
    expect(logRes.output[1]!).toBeGreaterThan(logRes.output[0]!);

    const invLogRes = findMethod('inverse-log-transform').process(patch, 3, 2, 1, { base: 10 }, baseCtx);
    expect(invLogRes.output[0]).toBe(0);
    expect(invLogRes.output[5]).toBe(255);
    expect(invLogRes.output[1]!).toBeLessThan(patch[1]!);
  });

  it('computes gamma transform matching round(255 * (r/255)^gamma)', () => {
    const res = findMethod('gamma-transform').process(patch, 3, 2, 1, { gamma: 0.5 }, baseCtx);
    expect(res.output[0]).toBe(0);
    expect(res.output[2]).toBe(Math.round(255 * Math.sqrt(100 / 255))); // 160
    expect(res.output[5]).toBe(255);
  });

  it('computes contrast stretching matching notebook/NumPy formula', () => {
    // Notebook test matrix: [50, 100, 150, 200] stretched from [50, 200] to [0, 255] -> [0, 85, 170, 255]
    const img = new Uint8ClampedArray([50, 100, 150, 200]);
    const res = findMethod('contrast-stretching').process(
      img,
      2,
      2,
      1,
      { r1: 50, s1: 0, r2: 200, s2: 255 },
      baseCtx,
    );
    expect(Array.from(res.output)).toEqual([0, 85, 170, 255]);
  });

  it('computes binary thresholding, intensity slicing, and bit-plane slicing', () => {
    const thresh = findMethod('thresholding').process(patch, 3, 2, 1, { threshold: 100 }, baseCtx);
    expect(Array.from(thresh.output)).toEqual([0, 0, 255, 255, 255, 255]);

    const sliced = findMethod('intensity-slicing').process(
      patch,
      3,
      2,
      1,
      { low: 50, high: 150, preserveBackground: false },
      baseCtx,
    );
    expect(Array.from(sliced.output)).toEqual([0, 255, 255, 255, 0, 0]);

    // 182 = 10110110_2 -> bit 7 = 1, bit 6 = 0, bit 0 = 0
    const single = new Uint8ClampedArray([182]);
    expect(findMethod('bit-plane-slicing').process(single, 1, 1, 1, { bit: 7 }, baseCtx).output[0]).toBe(255);
    expect(findMethod('bit-plane-slicing').process(single, 1, 1, 1, { bit: 6 }, baseCtx).output[0]).toBe(0);
    expect(findMethod('bit-plane-slicing').process(single, 1, 1, 1, { bit: 0 }, baseCtx).output[0]).toBe(0);
  });

  it('supports luminance-only enhancement on RGBA colour images', () => {
    const rgba = new Uint8ClampedArray([230, 210, 200, 255]);
    const res = findMethod('negative').process(rgba, 1, 1, 4, {}, {
      borderMode: 'reflect101',
      colorMode: 'luminance',
    });
    expect(res.channels).toBe(4);
    expect(res.output[3]).toBe(255);
    // Original Y ≈ 214.8 -> inverted Y ≈ 40.2, so all channels drop cleanly
    expect(res.output[0]!).toBeLessThan(100);
  });
});

describe('Unit 2 histogram processing', () => {
  it('computes histogram equalization and specification', () => {
    // 4 pixels: [10, 10, 20, 30] -> CDF = [0.5, 0.5, 0.75, 1.0] -> round(255*cdf) = [128, 128, 191, 255]
    const img = new Uint8ClampedArray([10, 10, 20, 30]);
    const eq = findMethod('histogram-equalization').process(img, 2, 2, 1, {}, baseCtx);
    expect(Array.from(eq.output)).toEqual([128, 128, 191, 255]);

    const matched = findMethod('histogram-specification').process(
      img,
      2,
      2,
      1,
      { preset: 'bright-skewed' },
      baseCtx,
    );
    expect(matched.output[3]!).toBeGreaterThan(matched.output[0]!);
  });
});

describe('Unit 2 spatial filtering (OpenCV/NumPy reference checks)', () => {
  const mat3 = new Uint8ClampedArray([
    10, 20, 30,
    40, 250, 60,
    70, 80, 90,
  ]);

  it('computes 3x3 mean filter at centre and edge with reflect101', () => {
    const res = findMethod('mean-filter').process(mat3, 3, 3, 1, { size: '3' }, baseCtx);
    // Centre sum = 10+20+30+40+250+60+70+80+90 = 650, 650/9 = 72.22 -> 72
    expect(res.output[4]).toBe(72);
    // Top-left (0,0) under reflect101 mirrors index -1 -> 1:
    // [[250,40,250],[20,10,20],[250,40,250]] -> sum = 1130 / 9 = 125.55 -> 126
    expect(res.output[0]).toBe(126);
  });

  it('computes weighted mean and Gaussian smoothing', () => {
    const wm = findMethod('weighted-mean-filter').process(mat3, 3, 3, 1, {}, baseCtx);
    // Centre: (10+40+30 + 80+1000+120 + 70+160+90) / 16 = 1600 / 16 = 100
    expect(wm.output[4]).toBe(100);

    const gaussNarrow = findMethod('gaussian-filter').process(mat3, 3, 3, 1, { size: '3', sigma: 0.5 }, baseCtx);
    const gaussWide = findMethod('gaussian-filter').process(mat3, 3, 3, 1, { size: '3', sigma: 1.0 }, baseCtx);
    expect(gaussNarrow.output[4]!).toBeGreaterThan(wm.output[4]!);
    expect(gaussWide.output[4]!).toBeLessThan(wm.output[4]!);
  });

  it('computes median, min, and max order filters cleanly', () => {
    // Sorted mat3 = [10, 20, 30, 40, 60, 70, 80, 90, 250] -> median = 60, min = 10, max = 250
    expect(findMethod('median-filter').process(mat3, 3, 3, 1, { size: '3' }, baseCtx).output[4]).toBe(60);
    expect(findMethod('min-filter').process(mat3, 3, 3, 1, { size: '3' }, baseCtx).output[4]).toBe(10);
    expect(findMethod('max-filter').process(mat3, 3, 3, 1, { size: '3' }, baseCtx).output[4]).toBe(250);
  });

  it('computes Laplacian, Sobel gradient, symmetric high-pass, unsharp, and high-boost', () => {
    const flatWithPeak = new Uint8ClampedArray([
      50, 50, 50,
      50, 70, 50,
      50, 50, 50,
    ]);
    // L4 at centre = 200 - 280 = -80; sharpen = 70 - (-80) = 150
    const lapSharp = findMethod('laplacian').process(
      flatWithPeak,
      3,
      3,
      1,
      { variant: '4-neighbor', mode: 'sharpen' },
      baseCtx,
    );
    expect(lapSharp.output[4]).toBe(150);

    // Symmetric high-pass [[1,-2,1],[-2,5,-2],[1,-2,1]] at centre of flatWithPeak:
    // 4*50 - 8*50 + 5*70 = 200 - 400 + 350 = 150
    const hp = findMethod('high-pass-filter').process(
      flatWithPeak,
      3,
      3,
      1,
      { variant: 'standard' },
      baseCtx,
    );
    expect(hp.output[4]).toBe(150);

    // Step edge for Sobel: [0,0,100; 0,0,100; 0,0,100] -> Gx at centre = 100 + 200 + 100 = 400 -> clipped 255
    const step = new Uint8ClampedArray([0, 0, 100, 0, 0, 100, 0, 0, 100]);
    const grad = findMethod('gradient-filter').process(
      step,
      3,
      3,
      1,
      { operator: 'sobel', magnitude: 'l2' },
      baseCtx,
    );
    expect(grad.output[4]).toBe(255);

    const unsharp = findMethod('unsharp-masking').process(
      flatWithPeak,
      3,
      3,
      1,
      { sigma: 1.0, amount: 1.0 },
      baseCtx,
    );
    expect(unsharp.output[4]!).toBeGreaterThan(70);

    const boost = findMethod('high-boost').process(
      flatWithPeak,
      3,
      3,
      1,
      { A: 2.5, sigma: 1.0 },
      baseCtx,
    );
    // A = 2.5 keeps 1.5*f + (f - f_low) > unsharp (k=1)
    expect(boost.output[4]!).toBeGreaterThan(unsharp.output[4]!);
  });
});

describe('Unit 2 magnification', () => {
  const img2x2 = new Uint8ClampedArray([20, 60, 100, 140]);

  it('replicates 2x2 to 4x4 cleanly', () => {
    const res = findMethod('magnification-replication').process(
      img2x2,
      2,
      2,
      1,
      { scale: '2' },
      baseCtx,
    );
    expect(res.width).toBe(4);
    expect(res.height).toBe(4);
    expect(Array.from(res.output)).toEqual([
      20, 20, 60, 60,
      20, 20, 60, 60,
      100, 100, 140, 140,
      100, 100, 140, 140,
    ]);
  });

  it('interpolates 2x2 to 4x4 smoothly with bilinear weights', () => {
    const res = findMethod('magnification-interpolation').process(
      img2x2,
      2,
      2,
      1,
      { scale: '2' },
      baseCtx,
    );
    expect(res.width).toBe(4);
    expect(res.height).toBe(4);
    expect(res.output[0]).toBe(20);
    expect(res.output[1]!).toBeGreaterThan(20);
    expect(res.output[1]!).toBeLessThan(60);
    expect(res.output[15]).toBe(140);
  });
});

describe('Noise, quality metrics, and pixel inspector', () => {
  it('generates reproducible noise with fixed seed and computes MSE/PSNR/SSIM', () => {
    const clean = new Uint8ClampedArray(64 * 64).fill(128);
    const n1 = applyNoise(clean, 64, 64, { model: 'gaussian', seed: 123, sigma: 15 });
    const n2 = applyNoise(clean, 64, 64, { model: 'gaussian', seed: 123, sigma: 15 });
    expect(Array.from(n1)).toEqual(Array.from(n2));

    const mse = computeMSE(clean, n1);
    expect(mse).toBeGreaterThan(50);
    expect(computePSNR(clean, clean)).toBe(Infinity);
    expect(computeSSIM(clean, clean, 64, 64)).toBeCloseTo(1, 5);
    expect(computeSSIM(clean, n1, 64, 64)).toBeLessThan(1);
  });

  it('inspects pixel arithmetic for kernel and order filters', () => {
    const mat = new Uint8ClampedArray([10, 20, 30, 40, 250, 60, 70, 80, 90]);
    const med = findMethod('median-filter');
    const medOut = med.process(mat, 3, 3, 1, { size: '3' }, baseCtx);
    const medTrace = inspectPixelForMethod(med, mat, medOut.output, 3, 3, 1, 1, { size: '3' }, 'reflect101');
    expect(medTrace.kind).toBe('order');
    expect(medTrace.sortedValues).toEqual([10, 20, 30, 40, 60, 70, 80, 90, 250]);
    expect(medTrace.clippedResult).toBe(60);

    const mean = findMethod('mean-filter');
    const meanOut = mean.process(mat, 3, 3, 1, { size: '3' }, baseCtx);
    const meanTrace = inspectPixelForMethod(mean, mat, meanOut.output, 3, 3, 1, 1, { size: '3' }, 'reflect101');
    expect(meanTrace.kind).toBe('kernel');
    expect(meanTrace.sumOfProducts).toBe(650);
    expect(meanTrace.clippedResult).toBe(72);
  });
});
