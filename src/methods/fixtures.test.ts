/** Compares every method with NumPy / OpenCV / SciPy outputs saved by tests/fixtures/make_fixtures.py. */
import { describe, expect, it } from 'vitest';
import fixtures from '../../tests/fixtures/unit2.json';
import { mse, psnr } from '../core/stats';
import { ssim } from '../core/ssim';
import type { Params, RunFn } from './types';

const ctx = { border: 'reflect101' as const, levels: 256 };
const modules = import.meta.glob<RunFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'run', eager: true });
const runOf = (id: string): RunFn => {
  const entry = Object.entries(modules).find(([p]) => p.endsWith(`/${id}.ts`));
  if (!entry) throw new Error(id);
  return entry[1];
};

const base = { ...fixtures.image, data: Float32Array.from(fixtures.image.data) };
const low = { ...fixtures.low, data: Float32Array.from(fixtures.low.data) };

// fixture name -> [method id, which input]
const which: Record<string, [string, 'base' | 'low']> = {
  mean3: ['mean-filter', 'base'], mean5: ['mean-filter', 'base'], weighted3: ['weighted-mean-filter', 'base'],
  gaussian5_s1: ['gaussian-filter', 'base'], median3: ['median-filter', 'base'], median5: ['median-filter', 'base'],
  min3: ['min-filter', 'base'], max3: ['max-filter', 'base'],
  laplacian4_response: ['laplacian', 'base'], laplacian8_sharpened: ['laplacian', 'base'],
  highpass_sum1: ['high-pass', 'base'], highpass_sum0: ['high-pass', 'base'],
  'unsharp_s1.5_k1': ['unsharp-mask', 'base'], 'unsharp_s1.5_k2.5': ['unsharp-mask', 'base'], 'highboost_A1.5_n3': ['high-boost', 'base'],
  sobel_gx: ['sobel', 'base'], sobel_mag: ['sobel', 'base'], sobel_sumabs: ['sobel', 'base'], prewitt_mag: ['prewitt', 'base'],
  roberts_mag: ['roberts', 'base'], roberts_gy: ['roberts', 'base'],
  replicate_x2: ['magnify-replication', 'base'], replicate_x3: ['magnify-replication', 'base'],
  bilinear_x2: ['magnify-bilinear', 'base'], bilinear_x3: ['magnify-bilinear', 'base'],
  'gamma_0.5': ['gamma', 'base'], 'gamma_2.2_c0.8': ['gamma', 'base'], log_auto: ['log', 'base'], inverse_log_auto: ['inverse-log', 'base'],
  negative: ['negative', 'base'], bitplane_5: ['bit-plane', 'base'], bitplane_top3: ['bit-plane', 'base'], threshold_100: ['threshold', 'base'],
  stretch_auto: ['contrast-stretch', 'base'], equalize: ['histogram-equalization', 'low'], specify_gauss: ['histogram-specification', 'low'],
};

describe('methods match NumPy / OpenCV / SciPy fixtures', () => {
  for (const [name, c] of Object.entries(fixtures.cases) as [string, { params: Params; expected: number[] }][]) {
    it(name, () => {
      const [id, which_] = which[name] ?? (() => { throw new Error(`no mapping for ${name}`); })();
      const src = which_ === 'base' ? base : low;
      const result = runOf(id)(src.data, src.w, src.h, c.params, ctx);
      expect(result.image.length).toBe(c.expected.length);
      let worst = 0;
      for (let i = 0; i < c.expected.length; i++) worst = Math.max(worst, Math.abs(result.image[i] - c.expected[i]));
      // float32 storage and float64 references differ by rounding only
      expect(worst).toBeLessThan(2e-3);
    });
  }
  it('every fixture case is mapped to a method', () => {
    expect(Object.keys(fixtures.cases).sort()).toEqual(Object.keys(which).sort());
  });
});

describe('metrics match scikit-image', () => {
  const m = fixtures.metrics;
  const a = Float32Array.from(m.a), b = Float32Array.from(m.b);
  it('mse and psnr', () => {
    expect(mse(a, b)).toBeCloseTo(m.mse, 8);
    expect(psnr(a, b)).toBeCloseTo(m.psnr, 8);
  });
  it('ssim', () => {
    expect(ssim(a, b, m.w, m.h)).toBeCloseTo(m.ssim, 6);
  });
});
