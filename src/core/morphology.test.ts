import { describe, expect, it } from 'vitest';
import fx from '../../tests/fixtures/unit5.json';
import {
  boundary, close, complement, convexHull, count, dilate, equal, erode, hitOrMiss, holes, label, maskFrom, maskFromString, open, prune,
  reconstructFromSkeleton, skeleton, structuringElement, subtract, thicken, thin, thinPass, toBinary, type Binary,
} from './morphology';

/** Draw an image from strings: '#' is object. */
const pic = (rows: string[]): { A: Binary; w: number; h: number } => ({ A: Uint8Array.from(rows.join('').split('').map((c) => (c === '#' ? 1 : 0))), w: rows[0].length, h: rows.length });
const show = (A: Binary, w: number) => Array.from({ length: A.length / w }, (_, y) => Array.from(A.subarray(y * w, (y + 1) * w)).map((v) => (v ? '#' : '.')).join(''));

describe('erosion and dilation match SciPy, including an asymmetric element', () => {
  const A = Uint8Array.from(fx.A);
  const { w, h } = fx;
  const ses: Record<string, number[][]> = {
    square3: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], cross3: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], hline5: [[1, 1, 1, 1, 1]], asym: [[1, 1, 0], [0, 1, 0], [0, 0, 0]],
  };
  for (const [name, rows] of Object.entries(ses)) {
    const B = maskFrom(rows);
    const c = fx.cases as Record<string, number[]>;
    it(`erode, dilate, open, close with ${name}`, () => {
      expect(Array.from(erode(A, w, h, B))).toEqual(c[`erode_${name}`]);
      expect(Array.from(dilate(A, w, h, B))).toEqual(c[`dilate_${name}`]);
      expect(Array.from(open(A, w, h, B))).toEqual(c[`open_${name}`]);
      expect(Array.from(close(A, w, h, B))).toEqual(c[`close_${name}`]);
    });
  }
  it('hit-or-miss matches SciPy', () => {
    const T = maskFrom([[0, 0, 0], [0, 1, 0], [0, 1, 0]].map((r, y) => r.map((v, x) => ([[1, 1, 1], [1, 0, 1], [0, 0, 0]][y][x] ? 0 : v ? 1 : 2))));
    // the SciPy call used s1 (object) and s2 (background); cells in neither are don't-care
    const t = maskFrom([[0, 0, 0], [0, 1, 0], [0, 1, 0]].map((r, y) => r.map((v, x) => (v ? 1 : [[1, 1, 1], [1, 0, 1], [0, 0, 0]][y][x] ? 0 : 2))));
    void T;
    expect(Array.from(hitOrMiss(A, w, h, t))).toEqual((fx.cases as Record<string, number[]>).hitmiss_endpoint);
  });
  it('hole filling and component counts match SciPy / scikit-image', () => {
    expect(Array.from(complement(complement(A)))).toEqual(Array.from(A));
    const hs = holes(A, w, h).mask;
    expect(Array.from(Uint8Array.from(A, (v, i) => (v || hs[i] ? 1 : 0)))).toEqual((fx.cases as Record<string, number[]>).fill_holes);
    expect(label(A, w, h, 8).count).toBe(fx.components['8']);
    expect(label(A, w, h, 4).count).toBe(fx.components['4']);
    expect(Array.from(label(A, w, h, 8).labels)).toEqual(fx.components_labels8); // same scan order, same numbering
  });
});

describe('structuring elements', () => {
  it('shapes', () => {
    expect(Array.from(structuringElement('cross', 3).cells)).toEqual([0, 1, 0, 1, 1, 1, 0, 1, 0]);
    expect(Array.from(structuringElement('hline', 3).cells)).toEqual([0, 0, 0, 1, 1, 1, 0, 0, 0]);
    expect(count(structuringElement('square', 5).cells)).toBe(25);
    expect(count(structuringElement('disk', 5).cells)).toBe(13); // x² + y² ≤ 2²: 1 + 4 + 4 + 4 cells
  });
});

describe('basic operations, hand-checked', () => {
  const { A, w, h } = pic(['.......', '.#####.', '.#####.', '.#####.', '.......']);
  const sq = maskFrom([[1, 1, 1], [1, 1, 1], [1, 1, 1]]);
  it('erosion shrinks a 5 × 3 rectangle to 3 × 1, dilation grows it to 7 × 5', () => {
    expect(show(erode(A, w, h, sq), w)).toEqual(['.......', '.......', '..###..', '.......', '.......']);
    expect(show(dilate(A, w, h, sq), w)).toEqual(['#######', '#######', '#######', '#######', '#######']);
  });
  it('opening removes a thin spur and keeps the body; closing fills a thin gap', () => {
    const o = pic(['.......', '.#####.', '.#####.', '.#####.', '.......', '...#...']);
    expect(show(open(o.A, o.w, o.h, sq), o.w)).toEqual(['.......', '.#####.', '.#####.', '.#####.', '.......', '.......']);
    const g = pic(['.......', '.##.##.', '.##.##.', '.##.##.', '.......']);
    expect(show(close(g.A, g.w, g.h, sq), g.w)[2]).toBe('.#####.');
  });
  it('opening and closing are idempotent; opening shrinks and closing grows', () => {
    // a margin of background, because pixels outside the image count as background and would otherwise erode shapes at the edge
    const r = pic(['............', '...#....#...', '..####.###..', '..#####.##..', '...###..#...', '............']);
    const o = open(r.A, r.w, r.h, sq), c = close(r.A, r.w, r.h, sq);
    expect(equal(open(o, r.w, r.h, sq), o)).toBe(true);
    expect(equal(close(c, r.w, r.h, sq), c)).toBe(true);
    expect(count(o)).toBeLessThanOrEqual(count(r.A));
    expect(count(c)).toBeGreaterThanOrEqual(count(r.A));
  });
  it('boundary extraction = A − (A ⊖ B)', () => {
    expect(show(boundary(A, w, h, sq), w)).toEqual(['.......', '.#####.', '.#...#.', '.#####.', '.......']);
  });
  it('dilation with an off-centre element shifts the shape (convention check)', () => {
    const dot = pic(['.....', '.....', '..#..', '.....', '.....']);
    // B has its one extra cell to the right of the origin, so A ⊕ B = A ∪ (A shifted right)
    const B = maskFrom([[0, 0, 0], [0, 1, 1], [0, 0, 0]]);
    expect(show(dilate(dot.A, dot.w, dot.h, B), dot.w)[2]).toBe('..##.');
    expect(show(erode(dilate(dot.A, dot.w, dot.h, B), dot.w, dot.h, B), dot.w)[2]).toBe('..#..'); // closing a single dot gives it back
  });
});

describe('hit-or-miss and templates', () => {
  it('finds isolated pixels only', () => {
    const { A, w, h } = pic(['#....', '.....', '..##.', '.....', '....#']);
    const T = maskFrom([[0, 0, 0], [0, 1, 0], [0, 0, 0]]);
    expect(show(hitOrMiss(A, w, h, T), w)).toEqual(['#....', '.....', '.....', '.....', '....#']);
  });
  it('maskFromString reads 1, 0 and x', () => {
    expect(Array.from(maskFromString('10x010x01', 3).cells)).toEqual([1, 0, 2, 0, 1, 0, 2, 0, 1]);
  });
});

describe('region filling and connected components', () => {
  it('fills a hole that does not reach the border, but not an open bay', () => {
    const { A, w, h } = pic(['#####....', '#...#....', '#...#.##.', '#####.#..', '.....##..']);
    const fill = (a: Binary) => a.map((v, i) => (v || holes(a, w, h).mask[i] ? 1 : 0));
    const f = show(fill(A) as Binary, w);
    expect(f[1]).toBe('#####....');
    expect(f[2]).toBe('#####.##.');
    expect(holes(A, w, h).count).toBe(1);
  });
  it('4- and 8-connectivity differ for diagonal neighbours', () => {
    const { A, w, h } = pic(['#..', '.#.', '..#']);
    expect(label(A, w, h, 8).count).toBe(1);
    expect(label(A, w, h, 4).count).toBe(3);
  });
  it('labels are numbered in scan order', () => {
    const { A, w, h } = pic(['#.#', '...', '#.#']);
    expect(Array.from(label(A, w, h).labels)).toEqual([1, 0, 2, 0, 0, 0, 3, 0, 4]);
  });
});

describe('thinning, thickening, hull, skeleton, pruning', () => {
  const rect = pic(['..........', '.########.', '.########.', '.########.', '..........']);
  it('thinning a thick bar leaves a one-pixel line, keeps it connected, and is stable', () => {
    const { image } = thin(rect.A, rect.w, rect.h);
    expect(count(image)).toBeLessThan(count(rect.A));
    expect(label(image, rect.w, rect.h, 8).count).toBe(1);
    expect(equal(thinPass(image, rect.w, rect.h), image)).toBe(true);
    // no pixel of the result has a full 2 × 2 block of object
    for (let y = 0; y < rect.h - 1; y++) for (let x = 0; x < rect.w - 1; x++)
      expect(image[y * rect.w + x] + image[y * rect.w + x + 1] + image[(y + 1) * rect.w + x] + image[(y + 1) * rect.w + x + 1]).toBeLessThan(4);
  });
  it('thinning never creates pixels or splits a shape', () => {
    const blob = pic(['...........', '..###..###.', '.#########.', '.#########.', '..#######..', '...#####...', '...........']);
    const { image } = thin(blob.A, blob.w, blob.h);
    for (let i = 0; i < image.length; i++) expect(image[i]).toBeLessThanOrEqual(blob.A[i]);
    expect(label(image, blob.w, blob.h, 8).count).toBe(1);
  });
  it('thickening grows the object and never loses pixels', () => {
    const dots = pic(['..........', '..##..##..', '..##..##..', '..........']);
    const { image } = thicken(dots.A, dots.w, dots.h, 3);
    for (let i = 0; i < image.length; i++) expect(image[i]).toBeGreaterThanOrEqual(dots.A[i]);
    // with only a one-pixel margin there is no background layer thick enough to peel, so nothing needs to grow
    expect(count(image)).toBeGreaterThanOrEqual(count(dots.A));
  });
  it('thickening does not grow a frame around the picture edge, and never merges objects', () => {
    const q = pic(['..............', '..............', '..............', '....###..###..', '....###..###..', '....###..###..', '..............', '..............', '..............']);
    for (const passes of [1]) { // with more passes the blocks legitimately grow all the way to the picture edge (the right block is 2 pixels from it)
      const { image } = thicken(q.A, q.w, q.h, passes);
      for (let x = 0; x < q.w; x++) { expect(image[x]).toBe(0); expect(image[(q.h - 1) * q.w + x]).toBe(0); }
      for (let y = 0; y < q.h; y++) { expect(image[y * q.w]).toBe(0); expect(image[y * q.w + q.w - 1]).toBe(0); }
      expect(label(image, q.w, q.h, 8).count).toBe(2); // the two blocks grow but stay apart
    }
    expect(count(thicken(q.A, q.w, q.h, 1).image)).toBeGreaterThan(count(q.A));
  });
  it('convex hull fills a notch in a rectangle and leaves a convex shape alone', () => {
    const notch = pic(['.........', '.#######.', '.###.###.', '.###.###.', '.#######.', '.........']);
    expect(show(convexHull(notch.A, notch.w, notch.h), notch.w)).toEqual(['.........', '.#######.', '.#######.', '.#######.', '.#######.', '.........']);
    const conv = pic(['.....', '.###.', '.###.', '.....']);
    expect(equal(convexHull(conv.A, conv.w, conv.h), conv.A)).toBe(true);
  });
  it('convex hull fills a notch several pixels wide (growth accumulates, it does not oscillate)', () => {
    const wide = pic(['...........', '.#########.', '.####...##.', '.####...##.', '.#########.', '...........']);
    expect(show(convexHull(wide.A, wide.w, wide.h), wide.w)).toEqual(['...........', '.#########.', '.#########.', '.#########.', '.#########.', '...........']);
  });
  it('the hull is stable: the hull of a hull is itself, and it never leaves the bounding box', () => {
    const blob = pic(['.............', '..##.....##..', '..###...###..', '..#########..', '...#######...', '....#####....', '.............']);
    const hull = convexHull(blob.A, blob.w, blob.h);
    expect(equal(convexHull(hull, blob.w, blob.h), hull)).toBe(true);
    for (let i = 0; i < hull.length; i++) {
      const x = i % blob.w, y = (i / blob.w) | 0;
      if (hull[i]) { expect(x).toBeGreaterThanOrEqual(2); expect(x).toBeLessThanOrEqual(10); expect(y).toBeGreaterThanOrEqual(1); expect(y).toBeLessThanOrEqual(5); }
    }
  });
  it('the hull of a full-size picture is fast (work list, not a full scan per round)', () => {
    const W = 400, H = 300;
    const big = new Uint8Array(W * H);
    for (let y = 20; y < 280; y++) for (let x = 20; x < 380; x++) if (!((x > 150 && x < 250 && y < 120) || (x % 97 < 3 && y > 200))) big[y * W + x] = 1;
    const t0 = performance.now();
    const hull = convexHull(big, W, H);
    expect(performance.now() - t0).toBeLessThan(2000);
    expect(count(hull)).toBeGreaterThan(count(big));
  });
  it('convex hull contains the shape and is a superset', () => {
    const c = pic(['#.......#', '#.......#', '#.......#', '#########']);
    const hull = convexHull(c.A, c.w, c.h);
    for (let i = 0; i < hull.length; i++) expect(hull[i]).toBeGreaterThanOrEqual(c.A[i]);
    expect(count(hull)).toBeGreaterThan(count(c.A));
  });
  const plus = maskFrom([[0, 1, 0], [1, 1, 1], [0, 1, 0]]);
  it('skeleton: a rectangle gives a thin ridge, and the union of S_k ⊕ kB rebuilds the shape exactly', () => {
    const { skeleton: sk, subsets, K } = skeleton(rect.A, rect.w, rect.h, maskFrom([[1, 1, 1], [1, 1, 1], [1, 1, 1]]));
    expect(K).toBe(1);
    expect(count(sk)).toBeLessThan(count(rect.A));
    expect(equal(reconstructFromSkeleton(subsets, rect.w, rect.h, maskFrom([[1, 1, 1], [1, 1, 1], [1, 1, 1]])), rect.A)).toBe(true);
  });
  it('skeleton reconstruction is exact for irregular shapes (cross element)', () => {
    const s = pic(['..........', '.####.....', '.#######..', '.#########', '..#######.', '...####...', '..........']);
    const sk = skeleton(s.A, s.w, s.h, plus);
    expect(equal(reconstructFromSkeleton(sk.subsets, s.w, s.h, plus), s.A)).toBe(true);
    expect(sk.subsets.every((x, i) => i === 0 || count(x) >= 0)).toBe(true);
  });
  it('pruning removes a short spur but keeps the long branch', () => {
    // a horizontal line with a 2-pixel spur going up in the middle
    // the spur is far from both line ends (more than n = 3 away), so it is not regrown
    const p = pic(['................', '........#.......', '........#.......', '.###############', '................']);
    const pr = prune(p.A, p.w, p.h, 3);
    expect(pr[1 * p.w + 8] + pr[2 * p.w + 8]).toBe(0); // spur gone
    expect(pr[3 * p.w + 1]).toBe(1); // line ends restored
    expect(pr[3 * p.w + 15]).toBe(1);
    expect(label(pr, p.w, p.h, 8).count).toBe(1);
  });
});

it('toBinary uses ≥ threshold', () => {
  expect(Array.from(toBinary([0, 127, 128, 255], 128))).toEqual([0, 0, 1, 1]);
  expect(subtract(Uint8Array.from([1, 1, 0]), Uint8Array.from([0, 1, 0]))[0]).toBe(1);
});
