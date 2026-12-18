/** Units 5 and 6 through the real method functions: SciPy / OpenCV / scikit-image fixtures, properties and inspector agreement. */
import { describe, expect, it } from 'vitest';
import f5 from '../../tests/fixtures/unit5.json';
import f6 from '../../tests/fixtures/unit6.json';
import type { BorderMode } from '../core/image';
import { methods } from './index';
import type { Params, RunFn, TraceFn } from './types';

const runs = import.meta.glob<RunFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'run', eager: true });
const traces = import.meta.glob<TraceFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'trace', eager: true });
const find = <T,>(m: Record<string, T>, id: string): T => Object.entries(m).find(([p]) => p.endsWith(`/${id}.ts`))![1];
const ctx = (border: BorderMode = 'reflect101') => ({ border, levels: 256 });
const defaults = (id: string): Params => Object.fromEntries(methods.find((m) => m.id === id)!.params.map((p) => [p.key, p.default]));
const go = (id: string, data: ArrayLike<number>, w: number, h: number, p: Params = {}, b: BorderMode = 'reflect101') =>
  find(runs, id)(Float32Array.from(data as ArrayLike<number>), w, h, { ...defaults(id), ...p }, ctx(b));
const bin255 = (a: ArrayLike<number>) => Array.from(a as ArrayLike<number>, (v) => (v ? 255 : 0));
const only01 = (a: ArrayLike<number>) => Array.from(a as ArrayLike<number>).every((v) => v === 0 || v === 255);

describe('Unit 5 methods match SciPy', () => {
  const { w, h } = f5;
  const A = bin255(f5.A);
  const c = f5.cases as Record<string, number[]>;
  const ses: Record<string, Params> = {
    square3: { shape: 'square', size: 3 }, cross3: { shape: 'cross', size: 3 }, hline5: { shape: 'hline', size: 5 }, asym: { shape: 'custom', custom: '110010000' },
  };
  for (const [name, p] of Object.entries(ses)) {
    it(`erosion, dilation, opening, closing with ${name}`, () => {
      for (const id of ['erosion', 'dilation', 'opening', 'closing']) {
        const key = id === 'erosion' ? 'erode' : id === 'dilation' ? 'dilate' : id === 'opening' ? 'open' : 'close';
        expect(Array.from(go(id, A, w, h, p).image), `${id}/${name}`).toEqual(bin255(c[`${key}_${name}`]));
      }
    });
  }
  it('hit-or-miss with a custom 0/1/x pattern matches SciPy', () => {
    expect(Array.from(go('hit-or-miss', A, w, h, { preset: 'custom', custom: '000' + '010' + 'x1x' }).image)).toEqual(bin255(c.hitmiss_endpoint));
  });
  it('region filling matches SciPy and reports the number of holes', () => {
    const r = go('region-filling', A, w, h);
    expect(Array.from(r.image)).toEqual(bin255(c.fill_holes));
    expect(String(r.extras?.note)).toMatch(/hole/);
  });
  it('connected components report the SciPy / scikit-image counts for both connectivities', () => {
    expect(go('connected-components', A, w, h, { connectivity: '8' }).extras?.count).toBe(f5.components['8']);
    expect(go('connected-components', A, w, h, { connectivity: '4' }).extras?.count).toBe(f5.components['4']);
  });
});

describe('Unit 5 shape operations (properties)', () => {
  const W = 14, H = 10;
  const A = bin255(Array.from({ length: W * H }, (_, i) => { const x = i % W, y = (i / W) | 0; return x >= 2 && x <= 11 && y >= 2 && y <= 7 && !(x >= 5 && x <= 8 && y === 4) ? 1 : 0; }));
  it('every method returns only 0 and 255 (or gray levels for the label and piece views)', () => {
    for (const id of ['erosion', 'dilation', 'opening', 'closing', 'morphological-gradient', 'white-tophat', 'black-tophat', 'boundary-extraction', 'region-filling', 'hit-or-miss', 'convex-hull', 'thinning', 'thickening', 'skeleton', 'pruning']) {
      expect(only01(go(id, A, W, H).image), id).toBe(true);
    }
  });
  it('gradient = dilation − erosion, top-hats are what opening removes and closing adds', () => {
    const dl = go('dilation', A, W, H).image, er = go('erosion', A, W, H).image, gr = go('morphological-gradient', A, W, H).image;
    for (let i = 0; i < A.length; i++) expect(gr[i]).toBe(dl[i] - er[i]);
    const op = go('opening', A, W, H).image, wt = go('white-tophat', A, W, H).image;
    for (let i = 0; i < A.length; i++) expect(wt[i]).toBe(A[i] - op[i]);
  });
  it('the skeleton can be rebuilt exactly, and the note says so', () => {
    const rebuilt = go('skeleton', A, W, H, { show: 'rebuilt', shape: 'square' });
    expect(Array.from(rebuilt.image)).toEqual(A);
    expect(String(rebuilt.extras?.note)).toContain('gives the object exactly');
    const pieces = go('skeleton', A, W, H, { show: 'pieces', shape: 'cross' });
    expect(Math.max(...pieces.image)).toBeLessThanOrEqual(255);
  });
  it('thinning keeps one component and removes pixels; the hull contains the object; boundary is inside the object', () => {
    const th = go('thinning', A, W, H).image;
    for (let i = 0; i < A.length; i++) expect(th[i]).toBeLessThanOrEqual(A[i]);
    const hull = go('convex-hull', A, W, H).image;
    for (let i = 0; i < A.length; i++) expect(hull[i]).toBeGreaterThanOrEqual(A[i]);
    const bd = go('boundary-extraction', A, W, H).image;
    for (let i = 0; i < A.length; i++) expect(bd[i]).toBeLessThanOrEqual(A[i]);
  });
  it('inspector traces for erosion and dilation agree with the images, for each element', () => {
    for (const id of ['erosion', 'dilation']) {
      const list: Params[] = [{ shape: 'square', size: 3 }, { shape: 'cross', size: 5 }, { shape: 'custom', custom: '110010000' }];
      for (const p of list) {
        const params = { ...defaults(id), ...p };
        const out = find(runs, id)(Float32Array.from(A), W, H, params, ctx());
        for (const [x, y] of [[0, 0], [2, 2], [6, 4], [11, 7], [13, 9], [5, 4]]) {
          const t = find(traces, id)(Float32Array.from(A), W, H, x, y, params, ctx());
          expect(t.raw, `${id} ${JSON.stringify(p)} (${x},${y})`).toBe(out.image[y * W + x]);
          expect(t.steps.length).toBeGreaterThan(1);
        }
      }
    }
  });
});

describe('Unit 6 methods match OpenCV and scikit-image', () => {
  const { w, h } = f6;
  const img = f6.img;
  const agree = (a: ArrayLike<number>, b: ArrayLike<number>) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] === b[i]) n++; return n / a.length; };
  it('Otsu threshold: foreground is img > t, with t from scikit-image', () => {
    const r = go('otsu-threshold', img, w, h);
    expect(r.extras?.t).toBe(f6.otsu);
    expect(Array.from(r.image)).toEqual(img.map((v) => (v > f6.otsu ? 255 : 0)));
  });
  for (const [name, c] of Object.entries(f6.cases) as [string, { params: Params; expected: number[] }][]) {
    if (name.startsWith('canny')) {
      it(`${name} through the method agrees with OpenCV`, () => {
        const r = go('canny', img, w, h, { sigma: 0, low: c.params.low, high: c.params.high, show: 'edges' }, 'replicate');
        expect(agree(r.image, c.expected.map((v) => v * 255))).toBeGreaterThan(0.99);
      });
    } else {
      it(`${name} through the method agrees with OpenCV on 95% of pixels`, () => {
        const r = go('adaptive-threshold', img, w, h, { size: c.params.size, C: c.params.C, mode: c.params.mode }, 'replicate');
        expect(agree(r.image, c.expected.map((v) => v * 255))).toBeGreaterThan(0.95);
      });
    }
  }
});

describe('Unit 6 methods (hand-checked)', () => {
  it('point detection marks only the isolated pixel; response view and flat image behave', () => {
    const a = Array(49).fill(10); a[24] = 200;
    const r = go('point-detection', a, 7, 7, { percent: 90, show: 'points' });
    expect(Array.from(r.image).reduce((s, v) => s + (v ? 1 : 0), 0)).toBe(1);
    expect(r.image[24]).toBe(255);
    expect(only01(go('point-detection', Array(49).fill(10), 7, 7).image)).toBe(true);
    expect(go('point-detection', Array(49).fill(10), 7, 7).image.every((v) => v === 0)).toBe(true);
  });
  it('line detection: a horizontal line is found by "horizontal" and "any", and not by "vertical"', () => {
    const a = Array(81).fill(10); for (let x = 0; x < 9; x++) a[4 * 9 + x] = 200;
    const hor = go('line-detection', a, 9, 9, { direction: 'horizontal', percent: 90, show: 'lines' }).image;
    expect(hor[4 * 9 + 4]).toBe(255);
    expect(go('line-detection', a, 9, 9, { direction: 'any', percent: 90, show: 'lines' }).image[4 * 9 + 4]).toBe(255);
    expect(go('line-detection', a, 9, 9, { direction: 'vertical', percent: 90, show: 'lines' }).image[4 * 9 + 4]).toBe(0);
  });
  it('global (iterative) threshold of two flat levels is their midpoint', () => {
    const a = Array.from({ length: 100 }, (_, i) => (i < 50 ? 30 : 170));
    const r = go('global-threshold', a, 10, 10);
    expect(Number(r.extras?.T)).toBeCloseTo(100, 6);
    expect(r.image[0]).toBe(0);
    expect(r.image[99]).toBe(255);
  });
  it('region growing: the seed is clamped into the image, and a zero tolerance on a flat patch fills the patch', () => {
    const a = Array.from({ length: 64 }, (_, i) => ((i % 8) < 4 ? 40 : 200));
    const r = go('region-growing', a, 8, 8, { seedX: 1, seedY: 1, T: 0, connectivity: '4' });
    expect(Array.from(r.image).filter((v) => v === 255)).toHaveLength(32);
    const clamped = go('region-growing', a, 8, 8, { seedX: 500, seedY: 500, T: 0, connectivity: '4' });
    expect(Array.from(clamped.image).filter((v) => v === 255)).toHaveLength(32); // clamped to (7, 7), which lies in the bright half
    expect(clamped.image[7 * 8 + 7]).toBe(255);
  });
  it('split and merge returns two regions for two flat halves, and the split view has more blocks than regions', () => {
    const a = Array.from({ length: 256 }, (_, i) => ((i % 16) < 6 ? 30 : 220)); // the boundary falls between 2 × 2 blocks
    const merged = go('split-and-merge', a, 16, 16, { T: 10, minSize: '2', show: 'merged' });
    expect(merged.extras?.regions).toBe(2);
    expect(Number(merged.extras?.blocks)).toBeGreaterThan(2);
    expect(new Set(merged.image).size).toBe(2);
    const split = go('split-and-merge', a, 16, 16, { T: 10, minSize: '2', show: 'split' });
    expect(new Set(split.image).size).toBeGreaterThanOrEqual(2);
    // a boundary through the middle of the smallest blocks leaves those blocks mixed: each stays a region of its own
    const odd = Array.from({ length: 256 }, (_, i) => ((i % 16) < 5 ? 30 : 220));
    expect(go('split-and-merge', odd, 16, 16, { T: 10, minSize: '2', show: 'merged' }).extras?.regions).toBe(2 + 8);
  });
  it('LoG finds a step edge; the response view is signed', () => {
    const a = Array.from({ length: 20 * 10 }, (_, i) => ((i % 20) < 10 ? 20 : 220));
    const z = go('log-edges', a, 20, 10, { sigma: 1.5, show: 'zero-crossings', step: 5 }, 'replicate').image;
    const cols = [...Array(20).keys()].filter((x) => z[5 * 20 + x]);
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.every((x) => Math.abs(x - 9.5) <= 1.5)).toBe(true);
    const resp = go('log-edges', a, 20, 10, { sigma: 1.5, show: 'response' }, 'replicate');
    expect(resp.display).toBe('signed-gray');
    expect(Math.min(...resp.image)).toBeLessThan(0);
  });
  it('Canny has three views, and swapped thresholds are put in order', () => {
    const a = Array.from({ length: 24 * 12 }, (_, i) => ((i % 24) < 12 ? 30 : 200));
    const edges = go('canny', a, 24, 12, { sigma: 0, low: 40, high: 100, show: 'edges' }, 'replicate');
    const swapped = go('canny', a, 24, 12, { sigma: 0, low: 100, high: 40, show: 'edges' }, 'replicate');
    expect(Array.from(swapped.image)).toEqual(Array.from(edges.image));
    expect(only01(go('canny', a, 24, 12, { sigma: 0, low: 40, high: 100, show: 'thin' }, 'replicate').image)).toBe(true);
    expect(go('canny', a, 24, 12, { sigma: 0, low: 40, high: 100, show: 'magnitude' }, 'replicate').display).toBe('minmax');
  });
  it('Hough lines finds the horizontal step edge at θ = 90°, draws it, and returns the accumulator', () => {
    const a = Array.from({ length: 40 * 30 }, (_, i) => (((i / 40) | 0) < 15 ? 30 : 220));
    const r = go('hough-lines', a, 40, 30, { sigma: 0, low: 40, high: 100, theta: 1, votes: 20, maxLines: 3, show: 'lines' }, 'replicate');
    expect(String(r.extras?.note)).toMatch(/θ = 90°/);
    const sec = r.extras?.secondary as { width: number; height: number; image: Float32Array };
    expect(sec.width).toBe(180);
    expect(sec.image.length).toBe(sec.width * sec.height);
    expect(r.image[14 * 40 + 20] === 255 || r.image[15 * 40 + 20] === 255).toBe(true); // a line pixel on the edge
    expect(r.image[2 * 40 + 20]).toBe(15); // elsewhere the image is dimmed to half (30 → 15)
  });
});

describe('inspector traces for Unit 6 agree with the images', () => {
  const W = 9, H = 7;
  const data = Float32Array.from({ length: W * H }, (_, i) => 20 + ((i * 53 + (i % 5) * 70) % 200));
  for (const id of ['point-detection', 'global-threshold', 'otsu-threshold', 'adaptive-threshold']) {
    for (const border of ['reflect101', 'zero', 'replicate'] as const) {
      it(`${id} (${border})`, () => {
        const p = id === 'point-detection' ? { ...defaults(id), show: 'response' } : defaults(id);
        const r = find(runs, id)(data, W, H, p, ctx(border));
        for (const [x, y] of [[0, 0], [8, 6], [4, 3], [0, 5]]) {
          const t = find(traces, id)(data, W, H, x, y, p, ctx(border));
          expect(t.steps.every((s) => !s.includes('NaN') && !s.includes('undefined'))).toBe(true);
          expect(t.raw).toBeCloseTo(r.image[y * W + x], 3);
        }
      });
    }
  }
});

describe('registry for the new methods', () => {
  it('grid parameters have defaults of the right length and states', () => {
    for (const m of methods) for (const p of m.params) if (p.kind === 'grid') {
      expect(String(p.default)).toHaveLength((p.gridSize ?? 3) ** 2);
      expect([...String(p.default)].every((c) => (p.gridStates === 3 ? '01x' : '01').includes(c)), `${m.id}.${p.key}`).toBe(true);
    }
  });
  it('binary-input methods are in the Unit 5 families and take black-and-white input', () => {
    for (const m of methods.filter((x) => x.input === 'binary')) expect(['morphology', 'shape-operations']).toContain(m.family);
  });
});
