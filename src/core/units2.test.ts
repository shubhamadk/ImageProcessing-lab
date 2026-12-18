import { describe, expect, it } from 'vitest';
import { boxKernel, convolve, correlate, flipKernel, gaussianKernel, reduceMax, reduceMedian, reduceMin, sizeForSigma, windowFilter } from './filter';
import { equalizationLut, specificationLut, targetCdfTable } from './histogram';
import { histogram } from './stats';
import { bilinear, centreCrop, replicate, resizeNearest } from './resample';
import { applyLuminance, hasColor } from './color';
import { addField, erlangField, exponentialField, gaussianField, rayleighField, rng, saltPepper, uniformField } from './noise';
import { ssim } from './ssim';

const img = (rows: number[][]) => ({ data: Float32Array.from(rows.flat()), w: rows[0].length, h: rows.length });
const out = (a: Float32Array) => Array.from(a);

describe('correlate and convolve', () => {
  // 3 × 3 image, kernel with a single 1 at the top-left: output(x, y) = input(x − 1, y − 1)
  const I = img([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  const K = [[1, 0, 0], [0, 0, 0], [0, 0, 0]];
  it('correlation with zero padding: hand-checked', () => {
    expect(out(correlate(I.data, 3, 3, K, 'zero'))).toEqual([0, 0, 0, 0, 1, 2, 0, 4, 5]);
  });
  it('reflect101 border supplies the mirrored pixel (edge not repeated)', () => {
    // centre pixel (0,0): neighbour up-left is (-1,-1) -> (1,1) = 5
    expect(correlate(I.data, 3, 3, K, 'reflect101')[0]).toBe(5);
    expect(correlate(I.data, 3, 3, K, 'replicate')[0]).toBe(1);
  });
  it('convolution flips the kernel; correlation does not', () => {
    const asym = [[0, 0, 0], [0, 0, 1], [0, 0, 0]]; // picks the right neighbour in correlation
    expect(correlate(I.data, 3, 3, asym, 'zero')[4]).toBe(6);
    expect(convolve(I.data, 3, 3, asym, 'zero')[4]).toBe(4);
    expect(flipKernel([[1, 2], [3, 4]])).toEqual([[4, 3], [2, 1]]);
  });
  it('3 × 3 mean of a hand-checked centre pixel', () => {
    expect(correlate(I.data, 3, 3, boxKernel(3), 'zero')[4]).toBeCloseTo(5, 5);
    // corner (0,0) with zero padding: (1+2+4+5)/9
    expect(correlate(I.data, 3, 3, boxKernel(3), 'zero')[0]).toBeCloseTo(12 / 9, 5);
  });
  it('rejects even kernels', () => {
    expect(() => correlate(I.data, 3, 3, [[1, 1], [1, 1]], 'zero')).toThrow();
  });
});

describe('kernels', () => {
  it('Gaussian kernel is symmetric, sums to 1 and peaks in the middle', () => {
    const k = gaussianKernel(5, 1);
    expect(k.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(k[2][2]).toBe(Math.max(...k.flat()));
    expect(k[0][1]).toBeCloseTo(k[1][0], 12);
  });
  it('size for sigma covers ±3σ', () => {
    expect(sizeForSigma(1)).toBe(7);
    expect(sizeForSigma(1.5)).toBe(11);
  });
});

describe('window filters', () => {
  const I = img([[10, 10, 10, 10], [10, 200, 10, 10], [10, 10, 10, 0], [10, 10, 10, 10]]);
  it('median removes an isolated spike (hand-checked)', () => {
    const m = windowFilter(I.data, 4, 4, 3, 'reflect101', reduceMedian, true);
    expect(m[1 * 4 + 1]).toBe(10); // neighbourhood is eight 10s and one 200
  });
  it('min and max over the window', () => {
    const mn = windowFilter(I.data, 4, 4, 3, 'reflect101', reduceMin);
    const mx = windowFilter(I.data, 4, 4, 3, 'reflect101', reduceMax);
    expect(mx[1 * 4 + 1]).toBe(200);
    expect(mn[2 * 4 + 2]).toBe(0); // window of (2,2) contains the 0 at (3,2)
  });
  it('zero padding contributes zeros to the window', () => {
    const mn = windowFilter(I.data, 4, 4, 3, 'zero', reduceMin);
    expect(mn[0]).toBe(0);
  });
});

describe('histogram equalization and specification', () => {
  // Textbook-style 3-bit example, L = 8, 16 pixels
  const values = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 7];
  const hist = histogram(values, 8);
  it('histogram counts', () => {
    expect(Array.from(hist)).toEqual([3, 4, 2, 1, 1, 2, 1, 2]);
  });
  it('s_k = round(7 · CDF) matches a hand calculation', () => {
    // cumulative counts 3, 7, 9, 10, 11, 13, 14, 16 → 7·cum/16 = 1.3125, 3.0625, 3.9375, 4.375, 4.8125, 5.6875, 6.125, 7
    expect(equalizationLut(hist)).toEqual([1, 3, 4, 4, 5, 6, 6, 7]);
  });
  it('rounds .5 upward', () => {
    expect(equalizationLut(histogram([0, 1], 4))).toEqual([2, 3, 3, 3]); // 3·0.5 = 1.5 → 2
  });
  it('target table for a flat shape: G = round(7 (q + 1) / 8), halves up', () => {
    // 0.875, 1.75, 2.625, 3.5, 4.375, 5.25, 6.125, 7 → 1, 2, 3, 4, 4, 5, 6, 7
    expect(targetCdfTable(Array(8).fill(1))).toEqual([1, 2, 3, 4, 4, 5, 6, 7]);
  });
  it('specification picks the z whose G(z) is closest to s_k, ties to the smallest z (hand-checked)', () => {
    // s = [1, 3, 4, 4, 5, 6, 6, 7] and G = [1, 2, 3, 4, 4, 5, 6, 7]
    expect(specificationLut(hist, Array(8).fill(1))).toEqual([0, 2, 3, 3, 5, 6, 6, 7]);
  });
  it('all target weight on one level sends most pixels there', () => {
    // G = [0, 0, 0, 0, 0, 7, 7, 7]; s = 1 and 3 are closer to 0, s ≥ 4 is closer to 7 (level 5)
    expect(targetCdfTable([0, 0, 0, 0, 0, 1, 0, 0])).toEqual([0, 0, 0, 0, 0, 7, 7, 7]);
    expect(specificationLut(hist, [0, 0, 0, 0, 0, 1, 0, 0])).toEqual([0, 0, 5, 5, 5, 5, 5, 5]);
  });
});

describe('resampling', () => {
  const I = img([[1, 5], [9, 3]]);
  it('replication copies pixels into blocks', () => {
    expect(out(replicate(I.data, 2, 2, 2))).toEqual([1, 1, 5, 5, 1, 1, 5, 5, 9, 9, 3, 3, 9, 9, 3, 3]);
  });
  it('bilinear ×2 keeps originals at even positions and averages between (hand-checked)', () => {
    const b = bilinear(I.data, 2, 2, 2);
    expect(out(b.subarray(0, 4))).toEqual([1, 3, 5, 5]); // 1, (1+5)/2, 5, then the last column repeats
    expect(out(b.subarray(4, 8))).toEqual([5, 4.5, 4, 4]); // row 1: average of rows 0 and 2 → (1+9)/2, ((1+5)/2+(9+3)/2)/2, …
    expect(out(b.subarray(8, 12))).toEqual([9, 6, 3, 3]);
  });
  it('helpers resize and crop', () => {
    expect(out(resizeNearest(I.data, 2, 2, 4, 4))).toEqual(out(replicate(I.data, 2, 2, 2)));
    expect(out(centreCrop(Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]), 3, 3, 1, 1))).toEqual([5]);
  });
});

describe('colour', () => {
  it('detects grey and colour', () => {
    expect(hasColor(new Uint8ClampedArray([10, 10, 10, 255, 90, 92, 91, 255]))).toBe(false);
    expect(hasColor(new Uint8ClampedArray([200, 10, 10, 255]))).toBe(true);
  });
  it('luminance change keeps the colour differences and reaches the target luminance', () => {
    const rgba = new Uint8ClampedArray([100, 150, 50, 255]);
    const y = 0.299 * 100 + 0.587 * 150 + 0.114 * 50;
    const res = applyLuminance(rgba, Float32Array.from([y]), Float32Array.from([y + 20]));
    expect(Array.from(res)).toEqual([120, 170, 70, 255]);
  });
});

describe('noise', () => {
  it('same seed, same numbers; different seed, different numbers', () => {
    expect(rng(5)()).toBe(rng(5)());
    expect(rng(5)()).not.toBe(rng(6)());
  });
  const n = 40000;
  const mean = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
  const std = (a: Float32Array) => {
    const m = mean(a);
    return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
  };
  it('Gaussian field has the requested mean and standard deviation', () => {
    const g = gaussianField(n, 10, 25, rng(1));
    expect(mean(g)).toBeCloseTo(10, 0);
    expect(std(g)).toBeCloseTo(25, 0);
  });
  it('uniform stays in range with mean (a + b) / 2', () => {
    const u = uniformField(n, -30, 50, rng(2));
    expect(Math.min(...u)).toBeGreaterThanOrEqual(-30);
    expect(Math.max(...u)).toBeLessThanOrEqual(50);
    expect(mean(u)).toBeCloseTo(10, 0);
  });
  it('Rayleigh, exponential and Erlang match their theoretical means', () => {
    expect(mean(rayleighField(n, 0, 2000, rng(3)))).toBeCloseTo(Math.sqrt((Math.PI * 2000) / 4), 0); // a + √(πb/4)
    expect(mean(exponentialField(n, 0.02, rng(4)))).toBeCloseTo(50, 0); // 1 / a
    expect(mean(erlangField(n, 0.1, 3, rng(5)))).toBeCloseTo(30, 0); // b / a
  });
  it('salt and pepper hits roughly the requested fractions with values 0 and peak', () => {
    const base = new Float32Array(n).fill(100);
    const r = saltPepper(base, 0.05, 0.1, 255, rng(6));
    const salt = r.filter((v) => v === 255).length / n;
    const pepper = r.filter((v) => v === 0).length / n;
    expect(salt).toBeCloseTo(0.05, 1);
    expect(pepper).toBeCloseTo(0.1, 1);
  });
  it('adding a field rounds and clips', () => {
    expect(out(addField(Float32Array.from([250, 5, 100]), Float32Array.from([20, -20, 0.4]), 255))).toEqual([255, 0, 100]);
  });
});

describe('ssim', () => {
  const rand = rng(9);
  const a = Float32Array.from({ length: 20 * 20 }, () => Math.floor(rand() * 256));
  it('is 1 for identical images', () => {
    expect(ssim(a, a, 20, 20)).toBeCloseTo(1, 10);
  });
  it('constant images follow the luminance term (2ab + C1) / (a² + b² + C1)', () => {
    const x = new Float32Array(144).fill(100);
    const y = new Float32Array(144).fill(120);
    const C1 = (0.01 * 255) ** 2;
    expect(ssim(x, y, 12, 12)).toBeCloseTo((2 * 100 * 120 + C1) / (100 ** 2 + 120 ** 2 + C1), 8);
  });
  it('falls when noise is added', () => {
    const noisy = addField(a, gaussianField(a.length, 0, 40, rng(10)), 255);
    expect(ssim(a, noisy, 20, 20)).toBeLessThan(0.9);
  });
});
