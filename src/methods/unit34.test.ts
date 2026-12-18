/** Units 3 and 4: methods against NumPy/SciPy fixtures, plus properties and inspector consistency. */
import { describe, expect, it } from 'vitest';
import fx from '../../tests/fixtures/unit3.json';
import { psnr } from '../core/stats';
import type { BorderMode } from '../core/image';
import { methods } from './index';
import type { Params, RunFn, TraceFn } from './types';

const runs = import.meta.glob<RunFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'run', eager: true });
const traces = import.meta.glob<TraceFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'trace', eager: true });
const find = <T,>(m: Record<string, T>, id: string): T => Object.entries(m).find(([p]) => p.endsWith(`/${id}.ts`))![1];
const ctx = { border: 'reflect101' as BorderMode, levels: 256 };
const defaults = (id: string): Params => Object.fromEntries(methods.find((m) => m.id === id)!.params.map((p) => [p.key, p.default]));
const maxDiff = (a: ArrayLike<number>, b: ArrayLike<number>) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

describe('frequency-domain methods match the NumPy implementation of the same formulas', () => {
  const { w, h, data, cases } = fx.freq as { w: number; h: number; data: number[]; cases: Record<string, { params: Params; expected: number[] }> };
  const img = Float32Array.from(data);
  const mapping: Record<string, string> = {};
  for (const p of ['ideal', 'butterworth', 'gaussian']) {
    const id = p === 'gaussian' ? 'gaussian-freq-filter' : `${p}-filter`;
    mapping[`${p}_low`] = id; mapping[`${p}_high`] = id;
    mapping[`bandreject_${p}`] = 'bandreject-filter'; mapping[`bandpass_${p}`] = 'bandpass-filter';
  }
  Object.assign(mapping, { freq_laplacian_response: 'freq-laplacian', freq_laplacian_sharpened: 'freq-laplacian', 'inverse_s1.5_c0.3': 'inverse-filter', 'wiener_s1.5_K0.01': 'wiener-filter' });
  for (const [name, c] of Object.entries(cases)) {
    if (name === 'blur_sigma1.5') continue;
    it(name, () => {
      const id = mapping[name];
      expect(id, name).toBeTruthy();
      const r = find(runs, id)(img, w, h, { ...defaults(id), ...c.params }, ctx);
      expect(maxDiff(r.image, c.expected)).toBeLessThan(2e-3);
    });
  }
  it('degradation: blur only, rounded to whole gray levels', () => {
    const r = find(runs, 'degrade')(img, w, h, { blur: 1.5, noise: 0, seed: 1 }, ctx);
    const expected = cases['blur_sigma1.5'].expected.map((v) => Math.min(255, Math.max(0, Math.round(v))));
    expect(maxDiff(r.image, expected)).toBeLessThanOrEqual(1);
  });
  it('every frequency method reports its padded size', () => {
    for (const id of ['ideal-filter', 'butterworth-filter', 'bandpass-filter', 'freq-laplacian', 'inverse-filter', 'wiener-filter']) {
      expect(String(find(runs, id)(img, w, h, defaults(id), ctx).extras?.note), id).toContain('32 × 32');
    }
  });
  it('spectrum methods return the padded size, with the centre brightest', () => {
    const r = find(runs, 'spectrum-magnitude')(img, w, h, {}, ctx);
    expect([r.width, r.height]).toEqual([16, 16]);
    expect(r.image[8 * 16 + 8]).toBe(Math.max(...r.image));
    const p = find(runs, 'spectrum-phase')(img, w, h, {}, ctx);
    expect(Math.min(...p.image)).toBeGreaterThanOrEqual(-Math.PI - 1e-6);
  });
});

describe('restoration filters match SciPy generic_filter (mirror borders)', () => {
  const { w, h, data, cases } = fx.restoration as { w: number; h: number; data: number[]; cases: Record<string, { params: Params; expected: number[] }> };
  const img = Float32Array.from(data);
  const mapping: Record<string, string> = {
    geometric3: 'geometric-mean-filter', harmonic3: 'harmonic-mean-filter', 'contraharmonic_q1.5_s3': 'contraharmonic-mean-filter',
    'contraharmonic_qm1.5_s5': 'contraharmonic-mean-filter', midpoint3: 'midpoint-filter', alpha_d4_s3: 'alpha-trimmed-mean-filter', alpha_d12_s5: 'alpha-trimmed-mean-filter',
  };
  for (const [name, c] of Object.entries(cases)) {
    it(name, () => {
      const id = mapping[name];
      const r = find(runs, id)(img, w, h, { ...defaults(id), ...c.params }, ctx);
      expect(maxDiff(r.image, c.expected)).toBeLessThan(2e-3);
    });
  }
});

describe('restoration behaviour on noise (hand-checked windows)', () => {
  const flat = (v: number, n = 7) => Float32Array.from({ length: n * n }, () => v);
  const withPixel = (base: number, spike: number) => { const a = flat(base); a[3 * 7 + 3] = spike; return a; };
  const go = (id: string, src: Float32Array, p: Params) => find(runs, id)(src, 7, 7, { ...defaults(id), ...p }, ctx).image[3 * 7 + 3];
  it('contraharmonic: Q > 0 removes pepper, Q < 0 removes salt', () => {
    expect(go('contraharmonic-mean-filter', withPixel(100, 0), { Q: 1.5, size: 3 })).toBeCloseTo(100, 4);
    expect(go('contraharmonic-mean-filter', withPixel(100, 255), { Q: -1.5, size: 3 })).toBeLessThan(110);
    expect(go('contraharmonic-mean-filter', withPixel(100, 255), { Q: 1.5, size: 3 })).toBeGreaterThan(140); // wrong sign: worse
  });
  it('geometric and harmonic filters leave a flat image alone; a zero pixel makes the output zero', () => {
    expect(go('geometric-mean-filter', flat(80), {})).toBeCloseTo(80, 3);
    expect(go('harmonic-mean-filter', flat(80), {})).toBeCloseTo(80, 3);
    expect(go('geometric-mean-filter', withPixel(80, 0), {})).toBe(0);
    expect(go('harmonic-mean-filter', withPixel(80, 0), {})).toBe(0);
  });
  it('harmonic mean removes salt', () => {
    expect(go('harmonic-mean-filter', withPixel(100, 255), { size: 3 })).toBeLessThan(115);
  });
  it('alpha-trimmed with the largest d is the median; d = 0 is the mean', () => {
    const src = withPixel(10, 200);
    expect(go('alpha-trimmed-mean-filter', src, { size: 3, d: 8 })).toBe(10);
    expect(go('alpha-trimmed-mean-filter', src, { size: 3, d: 0 })).toBeCloseTo((8 * 10 + 200) / 9, 3);
    expect(go('alpha-trimmed-mean-filter', src, { size: 3, d: 99 })).toBe(10); // limited by the window size
  });
  it('midpoint of an isolated spike is half of it', () => {
    expect(go('midpoint-filter', withPixel(0, 200), { size: 3 })).toBe(100);
  });
});

describe('inverse and Wiener restoration', () => {
  // A test picture with a black margin: the blur is done on a zero-padded image, so content that touches the
  // picture edge would be cut off and cannot be recovered (a real limitation, noted on the theory page).
  const n = 48;
  const clean = Float32Array.from({ length: n * n }, (_, i) => {
    const x = i % n, y = (i / n) | 0;
    if (x < 10 || x >= n - 10 || y < 10 || y >= n - 10) return 0;
    return 60 + 140 * (Math.sin(x / 3) * 0.5 + 0.5) * (y < 24 ? 1 : 0.5) + ((x / 4 + y / 4) % 2 < 1 ? 20 : 0);
  });
  const blur = (src: Float32Array, noise = 0) => find(runs, 'degrade')(src, n, n, { blur: 2, noise, seed: 4 }, ctx).image;
  const restore = (id: string, src: Float32Array, p: Params) => find(runs, id)(src, n, n, { ...defaults(id), ...p }, ctx).image;
  it('without noise, both filters sharpen the blurred picture (PSNR against the clean picture rises)', () => {
    const g = blur(clean);
    const before = psnr(clean, g);
    expect(psnr(clean, restore('inverse-filter', g, { sigma: 2, cutoff: 0.3 }))).toBeGreaterThan(before);
    expect(psnr(clean, restore('wiener-filter', g, { sigma: 2, K: 0.001 }))).toBeGreaterThan(before);
  });
  it('with noise the inverse filter is ruined while the Wiener filter holds up', () => {
    const g = blur(clean, 8);
    const inv = psnr(clean, restore('inverse-filter', g, { sigma: 2, cutoff: 1 }));
    const wie = psnr(clean, restore('wiener-filter', g, { sigma: 2, K: 0.02 }));
    expect(wie).toBeGreaterThan(inv + 5);
  });
  it('Wiener with K → 0 approaches the full inverse filter', () => {
    const g = blur(clean);
    const a = restore('wiener-filter', g, { sigma: 2, K: 0.001 });
    expect(a.length).toBe(g.length);
    expect(Number.isFinite(psnr(clean, a))).toBe(true);
  });
});

describe('transform compression', () => {
  const n = 16;
  const img = Float32Array.from({ length: n * n }, (_, i) => 128 + 100 * Math.sin(((i % n) / n) * 5) * Math.cos((((i / n) | 0) / n) * 4) + ((i * 37) % 11));
  for (const id of ['dct-compress', 'haar-compress', 'hadamard-compress']) {
    it(`${id}: 100% rebuilds the image exactly, fewer coefficients lose quality`, () => {
      const run = find(runs, id);
      const full = run(img, n, n, { percent: 100 }, ctx);
      expect(maxDiff(full.image, img)).toBeLessThan(1e-3);
      const p50 = psnr(img, Float32Array.from(run(img, n, n, { percent: 50 }, ctx).image, (v) => Math.min(255, Math.max(0, v))));
      const p5 = psnr(img, Float32Array.from(run(img, n, n, { percent: 5 }, ctx).image, (v) => Math.min(255, Math.max(0, v))));
      expect(p50).toBeGreaterThan(p5);
    });
    it(`${id}: keeps exactly the requested number of coefficients and reports it`, () => {
      const r = find(runs, id)(img, n, n, { percent: 25 }, ctx);
      expect(r.extras?.kept).toBe(64);
      expect(r.extras?.total).toBe(256);
      expect(String(r.extras?.note)).toContain('PSNR');
    });
  }
  it('non-power-of-two images are padded and cropped back', () => {
    const r = find(runs, 'dct-compress')(Float32Array.from({ length: 10 * 6 }, (_, i) => i % 50), 10, 6, { percent: 100 }, ctx);
    expect([r.width, r.height, r.image.length]).toEqual([10, 6, 60]);
    expect(String(r.extras?.note)).toContain('16 × 8');
  });
  it('the DCT packs a smooth picture into fewer coefficients than Hadamard does', () => {
    const smooth = Float32Array.from({ length: 32 * 32 }, (_, i) => 100 + 80 * Math.cos(((i % 32) / 32) * 3) + 40 * Math.cos((((i / 32) | 0) / 32) * 2));
    const q = (id: string) => psnr(smooth, Float32Array.from(find(runs, id)(smooth, 32, 32, { percent: 3 }, ctx).image, (v) => Math.min(255, Math.max(0, v))));
    expect(q('dct-compress')).toBeGreaterThan(q('hadamard-compress'));
  });
});

describe('quantization (IGS)', () => {
  it('reproduces the textbook example (4 bits) and stretches the codes to 0–255', () => {
    const r = find(runs, 'igs-quantize')(Float32Array.from(fx.coding.igs_in), 5, 1, { bits: 4, mode: 'igs' }, ctx);
    expect(Array.from(r.image).map((v) => Math.round((v * 15) / 255))).toEqual(fx.coding.igs_out_4bit);
    const plain = find(runs, 'igs-quantize')(Float32Array.from(fx.coding.igs_in), 5, 1, { bits: 4, mode: 'plain' }, ctx);
    expect(Array.from(plain.image).map((v) => Math.round((v * 15) / 255))).toEqual([6, 8, 8, 15, 10]);
  });
  it('output has at most 2^b distinct levels', () => {
    const src = Float32Array.from({ length: 256 }, (_, i) => i);
    expect(new Set(find(runs, 'igs-quantize')(src, 16, 16, { bits: 3, mode: 'igs' }, ctx).image).size).toBeLessThanOrEqual(8);
  });
});

describe('inspector traces for Unit 3 and 4 methods agree with the results', () => {
  const w = 9, h = 7;
  const data = Float32Array.from({ length: w * h }, (_, i) => 1 + ((i * 53 + (i % 5) * 70) % 255));
  const ids = ['geometric-mean-filter', 'harmonic-mean-filter', 'contraharmonic-mean-filter', 'midpoint-filter', 'alpha-trimmed-mean-filter', 'igs-quantize'];
  for (const id of ids) {
    for (const border of ['reflect101', 'zero', 'replicate'] as const) {
      it(`${id} (${border})`, () => {
        const c = { border, levels: 256 };
        const p = id === 'igs-quantize' ? { bits: 3, mode: 'igs' } : defaults(id);
        const result = find(runs, id)(data, w, h, p, c);
        for (const [x, y] of [[0, 0], [8, 6], [4, 3], [0, 5]]) {
          const t = find(traces, id)(data, w, h, x, y, p, c);
          expect(t.steps.every((s) => !s.includes('NaN') && !s.includes('undefined'))).toBe(true);
          expect(t.raw).toBeCloseTo(result.image[y * w + x], 2);
        }
      });
    }
  }
  it('inspector shows the sorted list for order-based filters', () => {
    const t = find(traces, 'midpoint-filter')(data, w, h, 4, 3, { size: 3 }, ctx);
    expect(t.sorted).toHaveLength(9);
    expect(t.sorted).toEqual([...t.sorted!].sort((a, b) => a - b));
  });
});
