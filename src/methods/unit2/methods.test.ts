import { describe, expect, it } from 'vitest';
import type { Params, RunFn, TraceFn } from '../types';

const modules = import.meta.glob<RunFn>(['./*.ts', '!./*.test.ts'], { import: 'run', eager: true });
const traces = import.meta.glob<TraceFn>(['./*.ts', '!./*.test.ts'], { import: 'trace', eager: true });
const get = <T,>(m: Record<string, T>, id: string): T => m[`./${id}.ts`];

import type { BorderMode } from '../../core/image';
const ctx: { border: BorderMode; levels: number } = { border: 'reflect101', levels: 256 };
/** Run a method on rows of numbers and return rows. */
function go(id: string, rows: number[][], params: Params = {}, c: Partial<typeof ctx> = {}) {
  const h = rows.length, w = rows[0].length;
  const r = get(modules, id)(Float32Array.from(rows.flat()), w, h, params, { ...ctx, ...c });
  const out: number[][] = [];
  for (let y = 0; y < r.height; y++) out.push(Array.from(r.image.subarray(y * r.width, (y + 1) * r.width)).map((v) => Number(v.toFixed(4))));
  return out;
}

describe('point operations (hand-checked)', () => {
  it('negative with L = 8', () => {
    expect(go('negative', [[1, 3, 4], [4, 5, 2], [1, 6, 7]], {}, { levels: 8 })).toEqual([[6, 4, 3], [3, 2, 5], [6, 1, 0]]);
  });
  it('log and inverse log keep black and white fixed with automatic c', () => {
    expect(go('log', [[0, 255]], { auto: true, c: 40 })).toEqual([[0, 255]]);
    expect(go('inverse-log', [[0, 255]], { auto: true, c: 40 })).toEqual([[0, 255]]);
  });
  it('log with a manual c: s = c ln(1 + r)', () => {
    expect(go('log', [[0, 9]], { auto: false, c: 10 })[0][1]).toBeCloseTo(10 * Math.log(10), 3);
  });
  it('contrast stretching: linear middle segment and the other two', () => {
    const p = { mode: 'manual', r1: 70, s1: 0, r2: 180, s2: 255 };
    expect(go('contrast-stretch', [[35, 70, 125, 180, 255]], p)).toEqual([[0, 0, 127.5, 255, 255]]);
    // first segment is s1/r1 · r; third is s2 + (L−1−s2)/(L−1−r2) · (r − r2)
    expect(go('contrast-stretch', [[35, 217.5]], { mode: 'manual', r1: 70, s1: 20, r2: 180, s2: 200 })).toEqual([[10, 227.5]]);
  });
  it('automatic stretch maps the image min and max to 0 and L − 1', () => {
    expect(go('contrast-stretch', [[100, 120, 140]], { mode: 'auto' })).toEqual([[0, 127.5, 255]]);
  });
  it('contrast stretching survives r1 = 0 and r2 = L − 1 without dividing by zero', () => {
    const out = go('contrast-stretch', [[0, 100, 255]], { mode: 'manual', r1: 0, s1: 10, r2: 255, s2: 250 })[0];
    expect(out.every(Number.isFinite)).toBe(true);
  });
  it('threshold uses r ≥ T', () => {
    expect(go('threshold', [[127, 128, 129]], { T: 128 })).toEqual([[0, 255, 255]]);
  });
  it('intensity slicing with and without background', () => {
    expect(go('intensity-slicing', [[99, 100, 150, 151]], { A: 100, B: 150, background: 'keep' })).toEqual([[99, 255, 255, 151]]);
    expect(go('intensity-slicing', [[99, 100, 150, 151]], { A: 100, B: 150, background: 'black' })).toEqual([[0, 255, 255, 0]]);
  });
  it('bit planes of 5 = 101 in a 3-bit image', () => {
    const at = (plane: number, mode = 'plane') => go('bit-plane', [[5]], { mode, plane }, { levels: 8 })[0][0];
    expect([at(0), at(1), at(2)]).toEqual([7, 0, 7]);
    expect(at(1, 'top')).toBe(4); // 101 with bit 0 cleared = 100
    expect(at(2, 'top')).toBe(4);
  });
  it('bit planes add back to the image', () => {
    const rows = [[0, 37, 200, 255]];
    const total = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => go('bit-plane', rows, { mode: 'plane', plane: k })[0].map((v) => (v / 255) * 2 ** k));
    const sum = rows[0].map((_, i) => total.reduce((s, p) => s + p[i], 0));
    expect(sum).toEqual(rows[0]);
  });
});

describe('histogram methods', () => {
  it('equalization on a 3-bit image matches the textbook table (L = 8)', () => {
    const rows = [[0, 0, 0, 1], [1, 1, 1, 2], [2, 3, 4, 5], [5, 6, 7, 7]];
    expect(go('histogram-equalization', rows, {}, { levels: 8 })).toEqual([[1, 1, 1, 3], [3, 3, 3, 4], [4, 4, 5, 6], [6, 6, 7, 7]]);
  });
  it('a flat image stays flat (all pixels share one level)', () => {
    const out = go('histogram-equalization', [[7, 7], [7, 7]])[0];
    expect(new Set(out).size).toBe(1);
  });
});

describe('spatial filters (hand-checked)', () => {
  const spike = [[0, 0, 0], [0, 10, 0], [0, 0, 0]];
  it('3 × 3 mean spreads a spike into nine tenths… of 10/9', () => {
    const out = go('mean-filter', spike, { size: 3 }, { border: 'zero' });
    out.flat().forEach((v) => expect(v).toBeCloseTo(10 / 9, 3));
  });
  it('weighted mean of a spike gives the kernel itself, scaled', () => {
    expect(go('weighted-mean-filter', spike, { size: '3' }, { border: 'zero' })).toEqual([[0.625, 1.25, 0.625], [1.25, 2.5, 1.25], [0.625, 1.25, 0.625]]);
  });
  it('Laplacian of a spike (zero padding)', () => {
    const lap = go('laplacian', spike, { neighbours: 'four', output: 'laplacian' }, { border: 'zero' });
    expect(lap).toEqual([[0, 10, 0], [10, -40, 10], [0, 10, 0]]);
    expect(go('laplacian', spike, { neighbours: 'four', output: 'sharpened' }, { border: 'zero' })[1][1]).toBe(50);
  });
  it('flat areas: sum-1 high-pass keeps them, sum-0 removes them, smoothing and sharpening leave them', () => {
    const flat = Array.from({ length: 5 }, () => Array(5).fill(100));
    expect(go('high-pass', flat, { kernel: 'sum1' })[2][2]).toBe(100);
    expect(go('high-pass', flat, { kernel: 'sum1-strong' })[2][2]).toBe(100);
    expect(go('high-pass', flat, { kernel: 'sum0' })[2][2]).toBe(0);
    expect(go('unsharp-mask', flat, { sigma: 1, amount: 3 })[2][2]).toBeCloseTo(100, 3);
    expect(go('high-boost', flat, { A: 1.5, size: 3 })[2][2]).toBeCloseTo(50, 3); // (A − 1) · 100
  });
  it('median removes an isolated spike, mean does not', () => {
    const rows = [[10, 10, 10], [10, 200, 10], [10, 10, 10]];
    expect(go('median-filter', rows, { size: 3 })[1][1]).toBe(10);
    expect(go('mean-filter', rows, { size: 3 })[1][1]).toBeCloseTo((8 * 10 + 200) / 9, 3);
  });
  it('even window sizes are nudged to the next odd size', () => {
    expect(go('median-filter', [[1, 2, 3], [4, 5, 6], [7, 8, 9]], { size: 2 })).toEqual(go('median-filter', [[1, 2, 3], [4, 5, 6], [7, 8, 9]], { size: 3 }));
  });
});

describe('gradient filters on a vertical step edge', () => {
  const step = Array.from({ length: 4 }, () => [0, 0, 10, 10]);
  const at = (id: string, params: Params) => go(id, step, params)[1][1]; // pixel just left of the step
  it('Sobel gx = (1 + 2 + 1) · 10 and gy = 0', () => {
    expect(at('sobel', { direction: 'gx', combine: 'magnitude' })).toBe(40);
    expect(at('sobel', { direction: 'gy', combine: 'magnitude' })).toBe(0);
    expect(at('sobel', { direction: 'both', combine: 'magnitude' })).toBe(40);
  });
  it('Prewitt gx = 30', () => {
    expect(at('prewitt', { direction: 'gx', combine: 'magnitude' })).toBe(30);
  });
  it('Roberts: gx = f(x, y) − f(x+1, y+1) = −10, gy = 10, magnitude √200', () => {
    expect(at('roberts', { direction: 'gx', combine: 'magnitude' })).toBe(-10);
    expect(at('roberts', { direction: 'gy', combine: 'magnitude' })).toBe(10);
    expect(at('roberts', { direction: 'both', combine: 'magnitude' })).toBeCloseTo(Math.sqrt(200), 3);
    expect(at('roberts', { direction: 'both', combine: 'sum-abs' })).toBe(20);
  });
});

describe('magnification output size', () => {
  it('doubles both sides', () => {
    expect(go('magnify-replication', [[1, 2]], { factor: 2 })).toEqual([[1, 1, 2, 2], [1, 1, 2, 2]]);
    expect(go('magnify-bilinear', [[0, 10]], { factor: 2 })).toEqual([[0, 5, 10, 10], [0, 5, 10, 10]]);
  });
});

describe('pixel inspector traces agree with the methods', () => {
  // A small image with structure so every branch (clipping, borders, spikes) is exercised.
  const w = 7, h = 5;
  const data = Float32Array.from({ length: w * h }, (_, i) => (i * 37 + (i % 4) * 90) % 256);
  const ids = Object.keys(modules).map((p) => p.slice(2, -3));
  const pixels: [number, number][] = [[0, 0], [w - 1, h - 1], [3, 2], [0, 3], [6, 0]];
  for (const id of ids) {
    for (const border of ['reflect101', 'zero', 'replicate'] as const) {
      it(`${id} (${border})`, () => {
        const cx = { border, levels: 256 };
        const meta = defaults(id);
        const result = get(modules, id)(data, w, h, meta, cx);
        for (const [x, y] of pixels) {
          if (x >= result.width || y >= result.height) continue;
          const t = get(traces, id)(data, w, h, x, y, meta, cx);
          expect(t.steps.length).toBeGreaterThan(0);
          expect(t.steps.every((s) => !s.includes('NaN') && !s.includes('undefined'))).toBe(true);
          const shown = result.image[y * result.width + x];
          // Lookup-table methods store the rounded level, so their trace is compared after rounding.
          if (id.startsWith('histogram-')) expect(Math.floor(t.raw + 0.5)).toBe(shown);
          else expect(t.raw).toBeCloseTo(shown, 3);
        }
      });
    }
  }
  function defaults(id: string): Params {
    // import lazily to avoid a cycle with the registry glob
    return DEFAULTS[id] ?? {};
  }
});

import { methods } from '../index';
const DEFAULTS: Record<string, Params> = Object.fromEntries(methods.map((m) => [m.id, Object.fromEntries(m.params.map((p) => [p.key, p.default]))]));

describe('inspector examples with known numbers', () => {
  const img = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  it('mean filter at the corner under reflect101', () => {
    // neighbourhood [[5,4,5],[2,1,2],[5,4,5]] sums to 33 → 33 / 9
    const t = get(traces, 'mean-filter')(img, 3, 3, 0, 0, { size: 3 }, ctx);
    expect(t.neighbourhood).toEqual([[5, 4, 5], [2, 1, 2], [5, 4, 5]]);
    expect(t.raw).toBeCloseTo(33 / 9, 6);
    expect(t.steps.some((s) => s.startsWith('Border:'))).toBe(true);
  });
  it('median shows the sorted list', () => {
    const t = get(traces, 'median-filter')(img, 3, 3, 0, 0, { size: 3 }, ctx);
    expect(t.sorted).toEqual([1, 2, 2, 4, 4, 5, 5, 5, 5]);
    expect(t.raw).toBe(4);
  });
  it('no border note in the interior', () => {
    const t = get(traces, 'mean-filter')(img, 3, 3, 1, 1, { size: 3 }, ctx);
    expect(t.steps.some((s) => s.startsWith('Border:'))).toBe(false);
    expect(t.raw).toBe(5);
  });
});
