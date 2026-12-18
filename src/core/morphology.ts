/** Binary morphology on 0/1 images. Pixels outside the image count as background (0). */

export type Binary = Uint8Array;

/** A rectangular grid of cells. For structuring elements: 1 = part of the element. For templates: 1 = must be object, 0 = must be background, 2 = don't care. */
export interface Mask {
  w: number;
  h: number;
  cells: Uint8Array;
}

export const DONT_CARE = 2;

export function toBinary(data: ArrayLike<number>, threshold = 128): Binary {
  return Uint8Array.from(data as ArrayLike<number>, (v) => (v >= threshold ? 1 : 0));
}

export const fromBinary = (b: ArrayLike<number>, peak = 255): Float32Array => Float32Array.from(b as ArrayLike<number>, (v) => (v ? peak : 0));

export const isBinaryImage = (data: ArrayLike<number>): boolean => {
  for (let i = 0; i < data.length; i++) if (data[i] !== 0 && data[i] !== 255) return false;
  return true;
};

export function maskFrom(rows: number[][]): Mask {
  return { h: rows.length, w: rows[0].length, cells: Uint8Array.from(rows.flat()) };
}

/** Parse "010111010" (row-major, '1', '0', 'x') into an n × n mask. */
export function maskFromString(s: string, n: number): Mask {
  const cells = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) cells[i] = s[i] === '1' ? 1 : s[i] === 'x' ? DONT_CARE : 0;
  return { w: n, h: n, cells };
}

export type SEShape = 'square' | 'cross' | 'disk' | 'hline' | 'vline';

/** Structuring element of odd side `size`, origin at the centre. */
export function structuringElement(shape: SEShape, size: number): Mask {
  const r = size >> 1;
  const cells = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x - r, dy = y - r;
      let on = true;
      if (shape === 'cross') on = dx === 0 || dy === 0;
      else if (shape === 'disk') on = dx * dx + dy * dy <= r * r;
      else if (shape === 'hline') on = dy === 0;
      else if (shape === 'vline') on = dx === 0;
      cells[y * size + x] = on ? 1 : 0;
    }
  return { w: size, h: size, cells };
}

function offsets(B: Mask): [number, number][] {
  const cx = B.w >> 1, cy = B.h >> 1;
  const out: [number, number][] = [];
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.cells[y * B.w + x] === 1) out.push([x - cx, y - cy]);
  return out;
}

const at = (A: Binary, w: number, h: number, x: number, y: number, outside = 0): number => (x < 0 || y < 0 || x >= w || y >= h ? outside : A[y * w + x]);

/** Reach of a structuring element from its origin, and the shifts as flat index offsets for interior pixels. */
function reach(offs: [number, number][], w: number) {
  let rx = 0, ry = 0;
  for (const [dx, dy] of offs) { rx = Math.max(rx, Math.abs(dx)); ry = Math.max(ry, Math.abs(dy)); }
  return { rx, ry, lin: Int32Array.from(offs, ([dx, dy]) => dy * w + dx) };
}

/** Erosion: z is kept if B placed at z fits inside A, i.e. A(z + b) = 1 for every b in B. */
export function erode(A: Binary, w: number, h: number, B: Mask): Binary {
  const offs = offsets(B);
  const { rx, ry, lin } = reach(offs, w);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let ok = offs.length > 0 ? 1 : 0;
      if (x >= rx && x < w - rx && y >= ry && y < h - ry) {
        const base = y * w + x; // the whole element lies inside the image: no bounds checks
        for (let k = 0; k < lin.length; k++) if (!A[base + lin[k]]) { ok = 0; break; }
      } else {
        for (const [dx, dy] of offs) if (!at(A, w, h, x + dx, y + dy)) { ok = 0; break; }
      }
      out[y * w + x] = ok;
    }
  return out;
}

/** Dilation: z is set if the reflected B placed at z touches A, i.e. A(z − b) = 1 for some b in B (the union of A shifted by each b). */
export function dilate(A: Binary, w: number, h: number, B: Mask): Binary {
  const offs = offsets(B);
  const { rx, ry, lin } = reach(offs, w);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let hit = 0;
      if (x >= rx && x < w - rx && y >= ry && y < h - ry) {
        const base = y * w + x;
        for (let k = 0; k < lin.length; k++) if (A[base - lin[k]]) { hit = 1; break; }
      } else {
        for (const [dx, dy] of offs) if (at(A, w, h, x - dx, y - dy)) { hit = 1; break; }
      }
      out[y * w + x] = hit;
    }
  return out;
}

export const open = (A: Binary, w: number, h: number, B: Mask): Binary => dilate(erode(A, w, h, B), w, h, B);
export const close = (A: Binary, w: number, h: number, B: Mask): Binary => erode(dilate(A, w, h, B), w, h, B);

export const subtract = (A: Binary, B: Binary): Binary => A.map((v, i) => (v && !B[i] ? 1 : 0)) as Binary;
export const union = (A: Binary, B: Binary): Binary => A.map((v, i) => (v || B[i] ? 1 : 0)) as Binary;
export const intersect = (A: Binary, B: Binary): Binary => A.map((v, i) => (v && B[i] ? 1 : 0)) as Binary;
export const complement = (A: Binary): Binary => A.map((v) => (v ? 0 : 1)) as Binary;
export const equal = (A: Binary, B: Binary): boolean => A.length === B.length && A.every((v, i) => v === B[i]);
export const count = (A: Binary): number => A.reduce((a, v) => a + v, 0);

/** Does the template match at (x, y)? 1-cells must be object, 0-cells background, don't-care cells are ignored. */
export function matchesAt(A: Binary, w: number, h: number, x: number, y: number, T: Mask, outside: 0 | 1 = 0): boolean {
  const cx = T.w >> 1, cy = T.h >> 1;
  for (let j = 0; j < T.h; j++)
    for (let i = 0; i < T.w; i++) {
      const t = T.cells[j * T.w + i];
      if (t === DONT_CARE) continue;
      if (at(A, w, h, x + i - cx, y + j - cy, outside) !== t) return false;
    }
  return true;
}

/** Hit-or-miss: 1 where every 1-cell of the template lies on the object and every 0-cell on the background. */
export function hitOrMiss(A: Binary, w: number, h: number, T: Mask, outside: 0 | 1 = 0): Binary {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = matchesAt(A, w, h, x, y, T, outside) ? 1 : 0;
  return out;
}

/** Boundary of A: A − (A ⊖ B). */
export const boundary = (A: Binary, w: number, h: number, B: Mask): Binary => subtract(A, erode(A, w, h, B));

// ---------- connected components ----------

export interface Labels {
  labels: Int32Array;
  count: number;
}

/** Label connected foreground pixels (value 1). Labels run from 1 to count; background is 0. */
export function label(A: Binary, w: number, h: number, connectivity: 4 | 8 = 8): Labels {
  const labels = new Int32Array(w * h);
  let next = 0;
  const stack: number[] = [];
  const nb: [number, number][] = connectivity === 8 ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] : [[0, -1], [-1, 0], [1, 0], [0, 1]];
  for (let start = 0; start < A.length; start++) {
    if (!A[start] || labels[start]) continue;
    next++;
    labels[start] = next;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w, y = (p / w) | 0;
      for (const [dx, dy] of nb) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (A[q] && !labels[q]) { labels[q] = next; stack.push(q); }
      }
    }
  }
  return { labels, count: next };
}

/** Background regions that do not touch the image border (4-connected), as a mask. */
export function holes(A: Binary, w: number, h: number): { mask: Binary; count: number } {
  const bg = complement(A);
  const { labels, count: n } = label(bg, w, h, 4);
  const touches = new Uint8Array(n + 1);
  for (let x = 0; x < w; x++) { touches[labels[x]] = 1; touches[labels[(h - 1) * w + x]] = 1; }
  for (let y = 0; y < h; y++) { touches[labels[y * w]] = 1; touches[labels[y * w + w - 1]] = 1; }
  const mask = new Uint8Array(w * h);
  const seen = new Set<number>();
  for (let i = 0; i < mask.length; i++) if (labels[i] && !touches[labels[i]]) { mask[i] = 1; seen.add(labels[i]); }
  return { mask, count: seen.size };
}

// ---------- templates for the shape operations (rows top to bottom; 1 object, 0 background, 2 don't care) ----------

const x = DONT_CARE;
/** Thinning templates B1…B8: edges first, then corners, each turned 45° from the last. */
export const THINNING: Mask[] = [
  [[0, 0, 0], [x, 1, x], [1, 1, 1]],
  [[x, 0, 0], [1, 1, 0], [x, 1, x]],
  [[1, x, 0], [1, 1, 0], [1, x, 0]],
  [[x, 1, x], [1, 1, 0], [x, 0, 0]],
  [[1, 1, 1], [x, 1, x], [0, 0, 0]],
  [[x, 1, x], [0, 1, 1], [0, 0, x]],
  [[0, x, 1], [0, 1, 1], [0, x, 1]],
  [[0, 0, x], [0, 1, 1], [x, 1, x]],
].map(maskFrom);

/** End-point templates used by pruning. */
export const ENDPOINTS: Mask[] = [
  [[x, 0, 0], [1, 1, 0], [x, 0, 0]],
  [[x, 1, x], [0, 1, 0], [0, 0, 0]],
  [[0, 0, x], [0, 1, 1], [0, 0, x]],
  [[0, 0, 0], [0, 1, 0], [x, 1, x]],
  [[1, 0, 0], [0, 1, 0], [0, 0, 0]],
  [[0, 0, 1], [0, 1, 0], [0, 0, 0]],
  [[0, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0, 0, 0], [0, 1, 0], [1, 0, 0]],
].map(maskFrom);

/** Convex hull templates B¹…B⁴: object on one side, the centre background. */
export const HULL: Mask[] = [
  [[1, x, x], [1, 0, x], [1, x, x]],
  [[1, 1, 1], [x, 0, x], [x, x, x]],
  [[x, x, 1], [x, 0, 1], [x, x, 1]],
  [[x, x, x], [x, 0, x], [1, 1, 1]],
].map(maskFrom);

/** One pass of thinning with every template in order. */
export function thinPass(A: Binary, w: number, h: number, templates: Mask[] = THINNING, outside: 0 | 1 = 0): Binary {
  let cur = A;
  for (const t of templates) cur = subtract(cur, hitOrMiss(cur, w, h, t, outside));
  return cur;
}

/** Thinning repeated until nothing changes (or `maxPasses`). Returns the result and the number of passes that changed something. */
export function thin(A: Binary, w: number, h: number, maxPasses = 1000, outside: 0 | 1 = 0): { image: Binary; passes: number } {
  let cur = A;
  let passes = 0;
  while (passes < maxPasses) {
    const next = thinPass(cur, w, h, THINNING, outside);
    if (equal(next, cur)) break;
    cur = next;
    passes++;
  }
  return { image: cur, passes };
}

/**
 * Thickening is thinning of the background: A ⊙ B = (Aᶜ ⊗ B)ᶜ.
 * Pixels outside the image count as background of A, so the picture's edge is not peeled like the edge of an object.
 */
export function thicken(A: Binary, w: number, h: number, maxPasses = 1000): { image: Binary; passes: number } {
  const r = thin(complement(A), w, h, maxPasses, 1);
  return { image: complement(r.image), passes: r.passes };
}

/**
 * Grow A with one hull template: X_k = X_{k-1} ∪ (X_{k-1} ⊛ B), repeated until nothing is added.
 * Each round every candidate is judged against the previous round (all additions are applied together). After the first
 * round only pixels next to a newly added pixel can newly match, so only those are re-checked.
 */
function growWithTemplate(A: Binary, w: number, h: number, T: Mask, box: Binary): Binary {
  const X = Uint8Array.from(A);
  let candidates: number[] = [];
  for (let i = 0; i < X.length; i++) if (!X[i] && box[i]) candidates.push(i);
  const stamp = new Int32Array(w * h);
  let round = 0;
  while (candidates.length) {
    const added: number[] = [];
    for (const i of candidates) if (!X[i] && matchesAt(X, w, h, i % w, (i / w) | 0, T)) added.push(i);
    if (added.length === 0) break;
    for (const i of added) X[i] = 1;
    round++;
    candidates = [];
    for (const i of added) {
      const x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (!X[q] && box[q] && stamp[q] !== round) { stamp[q] = round; candidates.push(q); }
        }
    }
  }
  return X;
}

/**
 * Convex hull from the four templates: grow the object with each template until it stops changing, then take the union.
 * Growth is limited to the bounding box of A, as in the textbook, because the templates would otherwise never stop.
 * This is a morphological approximation: a concavity is filled only where object pixels line up along a whole side.
 */
export function convexHull(A: Binary, w: number, h: number): Binary {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let i = 0; i < A.length; i++) if (A[i]) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) box[y * w + x] = 1;
  let result: Binary = new Uint8Array(w * h);
  for (const T of HULL) result = union(result, growWithTemplate(A, w, h, T, box));
  return result;
}

/** Skeleton by Lantuéjoul's formula. Returns the skeleton, the subsets S_k and the largest k. */
export function skeleton(A: Binary, w: number, h: number, B: Mask): { skeleton: Binary; subsets: Binary[]; K: number } {
  const subsets: Binary[] = [];
  let E = A;
  while (count(E) > 0) {
    subsets.push(subtract(E, open(E, w, h, B)));
    E = erode(E, w, h, B);
  }
  let sk: Binary = new Uint8Array(w * h);
  for (const s of subsets) sk = union(sk, s);
  return { skeleton: sk, subsets, K: subsets.length - 1 };
}

/** Rebuild A from its skeleton subsets: the union over k of S_k dilated k times by B. */
export function reconstructFromSkeleton(subsets: Binary[], w: number, h: number, B: Mask): Binary {
  let out: Binary = new Uint8Array(w * h);
  subsets.forEach((s, k) => {
    let d = s;
    for (let i = 0; i < k; i++) d = dilate(d, w, h, B);
    out = union(out, d);
  });
  return out;
}

/** Pruning of short spurs: thin with the end-point templates n times, restore the real ends, and add them back. */
export function prune(A: Binary, w: number, h: number, n: number): Binary {
  let X1 = A;
  for (let i = 0; i < n; i++) X1 = thinPass(X1, w, h, ENDPOINTS);
  let X2: Binary = new Uint8Array(w * h);
  for (const t of ENDPOINTS) X2 = union(X2, hitOrMiss(X1, w, h, t));
  const H = maskFrom([[1, 1, 1], [1, 1, 1], [1, 1, 1]]);
  let X3 = X2;
  for (let i = 0; i < n; i++) X3 = intersect(dilate(X3, w, h, H), A);
  return union(X1, X3);
}
