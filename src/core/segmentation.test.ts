import { describe, expect, it } from 'vitest';
import fx from '../../tests/fixtures/unit6.json';
import { adaptiveThreshold, canny, drawLines, houghLines, iterativeThreshold, LINE_KERNELS, logKernel, otsuThreshold, POINT_KERNEL, quadSplit, regionGrow, splitAndMerge, zeroCrossings } from './segmentation';
import { correlate } from './filter';
import { histogram } from './stats';
import type { BorderMode } from './image';

const img = Float32Array.from(fx.img);
const { w, h } = fx;
const agree = (a: ArrayLike<number>, b: ArrayLike<number>) => { let same = 0; for (let i = 0; i < a.length; i++) if (a[i] === b[i]) same++; return same / a.length; };

describe('thresholds', () => {
  it('Otsu matches scikit-image on a bimodal sample and on the test picture', () => {
    expect(otsuThreshold(histogram(fx.otsu_bimodal.data)).t).toBe(fx.otsu_bimodal.t);
    expect(otsuThreshold(histogram(img)).t).toBe(fx.otsu);
  });
  it('Otsu hand-check: 4 pixels at 10 and 4 at 200 split anywhere between, first maximum wins', () => {
    const hist = new Array(256).fill(0); hist[10] = 4; hist[200] = 4;
    const { t, variance } = otsuThreshold(hist);
    expect(t).toBe(10); // class 0 = {≤ 10}
    expect(variance[10]).toBeCloseTo(0.25 * 190 ** 2, 8); // w0 w1 (m0 − m1)² = ½ · ½ · 190²
    expect(variance[100]).toBeCloseTo(variance[10], 8);
  });
  it('iterative global threshold converges to the midpoint of the two means', () => {
    const data = [...Array(50).fill(20), ...Array(50).fill(180)];
    const { T, iterations } = iterativeThreshold(data);
    expect(T).toBeCloseTo(100, 6);
    expect(iterations).toBeLessThan(5);
    expect(iterativeThreshold(Array(10).fill(7)).T).toBe(7); // a flat image does not divide by zero
  });
  for (const [name, c] of Object.entries(fx.cases)) {
    if (!name.startsWith('adaptive')) continue;
    it(`adaptive threshold ${name}: with OpenCV's rounding of the local mean the results agree on 99% of pixels, and in floating point on 95%`, () => {
      const p = (c as any).params;
      const { binary, local } = adaptiveThreshold(img, w, h, p.size, p.C, p.mode, 'replicate' as BorderMode);
      const expected = (c as any).expected as number[];
      // OpenCV stores the local mean as an 8-bit number, so it compares with a whole-number mean
      const rounded = Uint8Array.from(img, (v, i) => (v > Math.floor(local[i] + 0.5) - p.C ? 1 : 0));
      expect(agree(rounded, expected)).toBeGreaterThan(0.99);
      expect(agree(binary, expected)).toBeGreaterThan(0.95);
    });
  }
  it('adaptive threshold copes with uneven light where a global one fails', () => {
    // dark text-like stripes on a ramp of light
    const W = 40, H = 10;
    const doc = Float32Array.from({ length: W * H }, (_, i) => 80 + 150 * ((i % W) / W) - (((i % W) % 8) < 2 ? 60 : 0));
    const { binary } = adaptiveThreshold(doc, W, H, 9, 5, 'mean', 'replicate');
    const darkLeft = [...Array(10).keys()].filter((x) => x % 8 < 2).every((x) => binary[5 * W + x] === 0);
    const darkRight = [...Array(10).keys()].map((x) => x + 28).filter((x) => x % 8 < 2).every((x) => binary[5 * W + x] === 0);
    expect(darkLeft && darkRight).toBe(true);
    expect(binary[5 * W + 2]).toBe(1); // paper on the left is white too
  });
});

describe('point, line and LoG detection', () => {
  it('the point kernel sums to zero and responds to an isolated pixel with 8×', () => {
    expect(POINT_KERNEL.flat().reduce((a, b) => a + b, 0)).toBe(0);
    const a = new Float32Array(25); a[12] = 10;
    expect(correlate(a, 5, 5, POINT_KERNEL, 'zero')[12]).toBe(80);
    expect(correlate(new Float32Array(25).fill(50), 5, 5, POINT_KERNEL, 'zero')[12]).toBe(0);
  });
  it('each line kernel responds most to its own direction', () => {
    const horiz = new Float32Array(49); for (let x = 0; x < 7; x++) horiz[3 * 7 + x] = 100;
    const diag = new Float32Array(49); for (let i = 0; i < 7; i++) diag[i * 7 + i] = 100;
    const resp = (k: number[][], a: Float32Array) => correlate(a, 7, 7, k, 'zero')[24];
    expect(resp(LINE_KERNELS.horizontal, horiz)).toBe(600);
    expect(resp(LINE_KERNELS.vertical, horiz)).toBeLessThan(resp(LINE_KERNELS.horizontal, horiz));
    expect(resp(LINE_KERNELS.minus45, diag)).toBe(600);
    expect(resp(LINE_KERNELS.plus45, diag)).toBeLessThan(resp(LINE_KERNELS.minus45, diag));
  });
  it('LoG kernel sums to zero, is negative at the centre and positive further out', () => {
    const k = logKernel(1.5);
    expect(k.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(0, 10);
    const c = k.length >> 1;
    expect(k[c][c]).toBeLessThan(0);
    expect(k[c][c + 3]).toBeGreaterThan(0);
  });
  it('zero crossings sit on a step edge', () => {
    const W = 20, H = 8;
    const step = Float32Array.from({ length: W * H }, (_, i) => ((i % W) < 10 ? 20 : 220));
    const r = correlate(step, W, H, logKernel(1.5), 'replicate');
    const z = zeroCrossings(r, W, H, 1);
    const cols = [...Array(W).keys()].filter((x) => z[4 * W + x]);
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.every((x) => Math.abs(x - 9.5) <= 1.5)).toBe(true);
    expect(zeroCrossings(r, W, H, 1e9).every((v) => v === 0)).toBe(true); // a high step requirement removes them
  });
});

describe('Canny', () => {
  for (const [name, c] of Object.entries(fx.cases)) {
    if (!name.startsWith('canny')) continue;
    it(`${name} agrees with OpenCV on at least 99% of pixels, and on the edge pixels themselves`, () => {
      const p = (c as any).params;
      const { edges } = canny(img, w, h, 0, p.low, p.high, 'replicate');
      const expected = (c as any).expected as number[];
      expect(agree(edges, expected)).toBeGreaterThan(0.99);
      let both = 0, either = 0;
      for (let i = 0; i < edges.length; i++) { if (edges[i] && expected[i]) both++; if (edges[i] || expected[i]) either++; }
      expect(both / either).toBeGreaterThan(0.8); // overlap of the two edge sets
    });
  }
  it('finds a step edge as a thin line, and nothing in a flat image', () => {
    const W = 24, H = 12;
    const step = Float32Array.from({ length: W * H }, (_, i) => ((i % W) < 12 ? 30 : 200));
    const { edges } = canny(step, W, H, 0, 40, 100, 'replicate');
    const cols = [...Array(W).keys()].filter((x) => edges[6 * W + x]);
    expect(cols).toHaveLength(1);
    expect([11, 12]).toContain(cols[0]);
    expect(canny(new Float32Array(W * H).fill(90), W, H, 1, 10, 30, 'replicate').edges.every((v) => v === 0)).toBe(true);
  });
  it('weak edges survive only when connected to a strong one (hysteresis)', () => {
    const W = 30, H = 9;
    // a vertical edge whose contrast fades from strong (top) to weak (bottom), plus an isolated weak edge on the right
    const a = Float32Array.from({ length: W * H }, (_, i) => {
      const x = i % W, y = (i / W) | 0;
      const contrast = y < 4 ? 160 : 70;
      return x < 10 ? 20 : 20 + contrast;
    });
    const hyst = canny(a, W, H, 0, 150, 500, 'replicate').edges; // low = 150, high = 500 in gradient units
    const strongRow = [...Array(W).keys()].some((x) => hyst[2 * W + x]);
    const weakRowLinked = [...Array(W).keys()].some((x) => hyst[6 * W + x]);
    expect(strongRow).toBe(true);
    expect(weakRowLinked).toBe(true); // weak pixels attached to the strong part survive
    const noLink = canny(a.map((v, i) => ((i / W) | 0) < 4 ? 20 : v), W, H, 0, 150, 500, 'replicate').edges;
    expect([...Array(W).keys()].some((x) => noLink[6 * W + x])).toBe(false); // with no strong part nothing survives
  });
  it('a larger σ removes isolated noise edges', () => {
    const noisy = Float32Array.from({ length: 40 * 40 }, (_, i) => 100 + ((i * 7919) % 31) - 15);
    const sharp = canny(noisy, 40, 40, 0, 20, 60, 'replicate').edges.reduce((a, b) => a + b, 0);
    const smooth = canny(noisy, 40, 40, 2, 20, 60, 'replicate').edges.reduce((a, b) => a + b, 0);
    expect(smooth).toBeLessThan(sharp);
  });
});

describe('Hough lines', () => {
  const make = (draw: (set: (x: number, y: number) => void) => void, W = 30, H = 30) => {
    const e = new Uint8Array(W * H);
    draw((x, y) => { e[y * W + x] = 1; });
    return { e, W, H };
  };
  it('a horizontal line y = 5 has ρ = 5 and θ = 90°, with one vote per pixel', () => {
    const { e, W, H } = make((s) => { for (let x = 0; x < 30; x++) s(x, 5); });
    const r = houghLines(e, W, H, 1, 1, 20, 3);
    expect(r.lines[0]).toEqual({ rho: 5, theta: 90, votes: 30 });
  });
  it('a vertical line x = 7 has ρ = 7 and θ = 0°', () => {
    const { e, W, H } = make((s) => { for (let y = 0; y < 30; y++) s(7, y); });
    expect(houghLines(e, W, H, 1, 1, 20, 3).lines[0]).toMatchObject({ rho: 7, theta: 0, votes: 30 });
  });
  it('a 45° diagonal x = y passes through the origin: ρ = 0, θ = 135°', () => {
    const { e, W, H } = make((s) => { for (let i = 0; i < 30; i++) s(i, i); });
    expect(houghLines(e, W, H, 1, 1, 20, 3).lines[0]).toMatchObject({ rho: 0, theta: 135 });
  });
  it('finds two crossing lines and nothing below the vote threshold', () => {
    const { e, W, H } = make((s) => { for (let i = 0; i < 30; i++) { s(i, 10); s(20, i); } });
    const r = houghLines(e, W, H, 1, 1, 25, 5);
    expect(r.lines).toHaveLength(2);
    expect(r.lines.map((l) => [l.rho, l.theta]).sort()).toEqual([[10, 90], [20, 0]].sort());
    expect(houghLines(e, W, H, 1, 1, 31, 5).lines).toHaveLength(0);
  });
  it('drawing the detected lines puts them back on the same pixels', () => {
    const { e, W, H } = make((s) => { for (let x = 0; x < 30; x++) s(x, 12); });
    const drawn = drawLines(houghLines(e, W, H, 1, 1, 20, 1).lines, W, H);
    for (let x = 0; x < W; x++) expect(drawn[12 * W + x]).toBe(1);
    expect(drawn.reduce((a, b) => a + b, 0)).toBe(W);
  });
});

describe('region growing and split-and-merge', () => {
  const W = 8, H = 6;
  const pic = Float32Array.from({ length: W * H }, (_, i) => ((i % W) < 4 ? 50 : 200) + (i % 3));
  it('grows only through similar pixels', () => {
    const r = regionGrow(pic, W, H, 1, 1, 5, 4);
    expect(r.reduce((a, b) => a + b, 0)).toBe(24); // the left half: 4 × 6
    expect(r[0 * W + 5]).toBe(0);
    expect(regionGrow(pic, W, H, 1, 1, 500, 4).reduce((a, b) => a + b, 0)).toBe(W * H); // a large T takes everything
    expect(regionGrow(pic, W, H, 99, 99, 5, 8).reduce((a, b) => a + b, 0)).toBe(0); // a seed outside the image grows nothing
  });
  it('4- and 8-connectivity differ across a diagonal gap', () => {
    const d = Float32Array.from([10, 0, 0, 0, 10, 0, 0, 0, 10]);
    expect(regionGrow(d, 3, 3, 0, 0, 1, 4).reduce((a, b) => a + b, 0)).toBe(1);
    expect(regionGrow(d, 3, 3, 0, 0, 1, 8).reduce((a, b) => a + b, 0)).toBe(3);
  });
  it('quadtree: a flat image is one block; a split stops at the minimum size', () => {
    expect(quadSplit(new Float32Array(64).fill(5), 8, 8, 0, 1)).toHaveLength(1);
    const noisy = Float32Array.from({ length: 64 }, (_, i) => (i * 37) % 256);
    expect(quadSplit(noisy, 8, 8, 0, 2).every((b) => b.w <= 2 && b.h <= 2)).toBe(true);
  });
  it('a picture with two flat halves splits and then merges back into two regions', () => {
    const half = Float32Array.from({ length: 16 * 16 }, (_, i) => ((i % 16) < 8 ? 30 : 220));
    const r = splitAndMerge(half, 16, 16, 10, 2);
    expect(r.regions).toBe(2);
    expect(r.blocks).toBeGreaterThanOrEqual(2);
    expect(r.means[0]).toBe(30);
    expect(r.means[15]).toBe(220);
  });
  it('split without merging gives more blocks than regions on a non-aligned boundary', () => {
    const odd = Float32Array.from({ length: 16 * 16 }, (_, i) => ((i % 16) < 5 ? 30 : 220));
    const r = splitAndMerge(odd, 16, 16, 10, 1);
    expect(r.blocks).toBeGreaterThan(r.regions);
    expect(r.regions).toBe(2);
  });
  it('works on sizes that are not powers of two', () => {
    const r = splitAndMerge(Float32Array.from({ length: 13 * 7 }, (_, i) => ((i % 13) < 6 ? 10 : 90)), 13, 7, 5, 1);
    expect(r.regionMap).toHaveLength(91);
    expect(r.regions).toBe(2);
  });
});
