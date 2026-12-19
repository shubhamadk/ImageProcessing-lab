export type StructuringElementShape = 'square' | 'cross' | 'diamond' | 'line-h' | 'line-v' | 'disk';

export interface StructuringElement {
  readonly rows: number;
  readonly cols: number;
  readonly shape: StructuringElementShape;
  readonly values: Uint8Array; // 1 = active member, 0 = ignore
}

/**
 * Builds a centered odd-sized binary structuring element.
 */
export function buildStructuringElement(
  shape: StructuringElementShape,
  size: number,
): StructuringElement {
  const s = Math.max(3, size | 1);
  const half = Math.floor(s / 2);
  const values = new Uint8Array(s * s);

  for (let r = 0; r < s; r++) {
    const dy = r - half;
    for (let c = 0; c < s; c++) {
      const dx = c - half;
      let on = false;
      switch (shape) {
        case 'square':
          on = true;
          break;
        case 'cross':
          on = dx === 0 || dy === 0;
          break;
        case 'diamond':
          on = Math.abs(dx) + Math.abs(dy) <= half;
          break;
        case 'line-h':
          on = dy === 0;
          break;
        case 'line-v':
          on = dx === 0;
          break;
        case 'disk':
          on = dx * dx + dy * dy <= (half + 0.25) * (half + 0.25);
          break;
      }
      values[r * s + c] = on ? 1 : 0;
    }
  }

  return { rows: s, cols: s, shape, values };
}

/**
 * Explicitly thresholds a grayscale plane into a 0/1 binary array.
 */
export function thresholdToBinary01(
  plane: ArrayLike<number>,
  threshold: number,
  invert = false,
): Uint8Array {
  const out = new Uint8Array(plane.length);
  for (let i = 0; i < plane.length; i++) {
    const v = plane[i] ?? 0;
    const fg = v >= threshold;
    out[i] = invert ? (fg ? 0 : 1) : fg ? 1 : 0;
  }
  return out;
}

export function binary01ToFloat255(bin: Uint8Array): Float64Array {
  const out = new Float64Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin[i] === 1 ? 255 : 0;
  }
  return out;
}

export function binaryErode(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
): Uint8Array {
  const out = new Uint8Array(width * height);
  const halfR = Math.floor(se.rows / 2);
  const halfC = Math.floor(se.cols / 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let fits = true;
      for (let kr = 0; kr < se.rows && fits; kr++) {
        const sy = y + kr - halfR;
        for (let kc = 0; kc < se.cols; kc++) {
          if (se.values[kr * se.cols + kc] !== 1) continue;
          const sx = x + kc - halfC;
          if (sx < 0 || sx >= width || sy < 0 || sy >= height || bin[sy * width + sx] !== 1) {
            fits = false;
            break;
          }
        }
      }
      out[y * width + x] = fits ? 1 : 0;
    }
  }
  return out;
}

export function binaryDilate(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
): Uint8Array {
  const out = new Uint8Array(width * height);
  const halfR = Math.floor(se.rows / 2);
  const halfC = Math.floor(se.cols / 2);

  // Dilation checks whether reflected SE overlaps foreground A
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let hits = false;
      for (let kr = 0; kr < se.rows && !hits; kr++) {
        const sy = y - (kr - halfR);
        if (sy < 0 || sy >= height) continue;
        for (let kc = 0; kc < se.cols; kc++) {
          if (se.values[kr * se.cols + kc] !== 1) continue;
          const sx = x - (kc - halfC);
          if (sx >= 0 && sx < width && bin[sy * width + sx] === 1) {
            hits = true;
            break;
          }
        }
      }
      out[y * width + x] = hits ? 1 : 0;
    }
  }
  return out;
}

export function binaryOpening(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
): Uint8Array {
  return binaryDilate(binaryErode(bin, width, height, se), width, height, se);
}

export function binaryClosing(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
): Uint8Array {
  return binaryErode(binaryDilate(bin, width, height, se), width, height, se);
}

export function binarySubtract(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] === 1 && b[i] === 0 ? 1 : 0;
  }
  return out;
}

export function binaryUnion(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] === 1 || b[i] === 1 ? 1 : 0;
  }
  return out;
}

export function binaryEqual(a: Uint8Array, b: Uint8Array): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * 3x3 Hit-or-Miss transform where template values are:
 *   1 = must match foreground (hit)
 *  -1 = must match background (miss)
 *   0 = don't care
 */
export function hitOrMiss3x3(
  bin: Uint8Array,
  width: number,
  height: number,
  template: readonly number[],
): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let match = true;
      for (let dy = -1; dy <= 1 && match; dy++) {
        const sy = y + dy;
        for (let dx = -1; dx <= 1; dx++) {
          const req = template[(dy + 1) * 3 + (dx + 1)] ?? 0;
          if (req === 0) continue;
          const sx = x + dx;
          const val = sx < 0 || sx >= width || sy < 0 || sy >= height ? 0 : bin[sy * width + sx]!;
          if (req === 1 && val !== 1) {
            match = false;
            break;
          }
          if (req === -1 && val !== 0) {
            match = false;
            break;
          }
        }
      }
      out[y * width + x] = match ? 1 : 0;
    }
  }
  return out;
}

/**
 * Rotates a 3x3 template clockwise by 90 degrees.
 */
function rotate3x3CW(m: readonly number[]): number[] {
  return [
    m[6]!, m[3]!, m[0]!,
    m[7]!, m[4]!, m[1]!,
    m[8]!, m[5]!, m[2]!,
  ];
}

export function buildHitOrMissPreset(
  preset: 'isolated-fg' | 'tl-corner' | 'tr-corner' | 'bl-corner' | 'br-corner' | 'endpoint',
): number[] {
  switch (preset) {
    case 'isolated-fg':
      return [-1, -1, -1, -1, 1, -1, -1, -1, -1];
    case 'tl-corner':
      return [-1, -1, -1, -1, 1, 1, -1, 1, 0];
    case 'tr-corner':
      return [-1, -1, -1, 1, 1, -1, 0, 1, -1];
    case 'bl-corner':
      return [-1, 1, 0, -1, 1, 1, -1, -1, -1];
    case 'br-corner':
      return [0, 1, -1, 1, 1, -1, -1, -1, -1];
    case 'endpoint':
      return [-1, -1, -1, -1, 1, -1, 0, 1, 0];
  }
}

export function morphologicalBoundary(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
): Uint8Array {
  const eroded = binaryErode(bin, width, height, se);
  return binarySubtract(bin, eroded);
}

/**
 * Fills interior background holes that are not connected to the image border
 * using morphological reconstruction (flood-fill from border background).
 */
export function fillHoles(
  bin: Uint8Array,
  width: number,
  height: number,
  connectivity: 4 | 8 = 4,
): { output: Uint8Array; filledPixels: number } {
  const visited = new Uint8Array(width * height);
  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const enqueue = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx] === 1 || bin[idx] === 1) return;
    visited[idx] = 1;
    queueX[tail] = x;
    queueY[tail] = y;
    tail++;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  const dirs =
    connectivity === 8
      ? [
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [-1, 1], [1, -1], [-1, -1],
        ]
      : [
          [1, 0], [-1, 0], [0, 1], [0, -1],
        ];

  while (head < tail) {
    const cx = queueX[head]!;
    const cy = queueY[head]!;
    head++;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx!;
      const ny = cy + dy!;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        enqueue(nx, ny);
      }
    }
  }

  const output = new Uint8Array(width * height);
  let filledPixels = 0;
  for (let i = 0; i < output.length; i++) {
    if (bin[i] === 1) {
      output[i] = 1;
    } else if (visited[i] === 0) {
      output[i] = 1;
      filledPixels++;
    }
  }

  return { output, filledPixels };
}

/**
 * Connected-component labelling via iterative BFS. Returns count, label buffer,
 * and a visualization Float64Array scaled to [0, 255].
 */
export function extractConnectedComponents(
  bin: Uint8Array,
  width: number,
  height: number,
  connectivity: 4 | 8 = 8,
): { count: number; labels: Int32Array; preview: Float64Array } {
  const n = width * height;
  const labels = new Int32Array(n);
  const queue = new Int32Array(n);
  let count = 0;

  const dirs =
    connectivity === 8
      ? [
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [-1, 1], [1, -1], [-1, -1],
        ]
      : [
          [1, 0], [-1, 0], [0, 1], [0, -1],
        ];

  for (let start = 0; start < n; start++) {
    if (bin[start] !== 1 || labels[start] !== 0) continue;
    count++;
    let head = 0;
    let tail = 0;
    labels[start] = count;
    queue[tail++] = start;

    while (head < tail) {
      const idx = queue[head++]!;
      const cx = idx % width;
      const cy = Math.floor(idx / width);
      for (const [dx, dy] of dirs) {
        const nx = cx + dx!;
        const ny = cy + dy!;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (bin[nIdx] === 1 && labels[nIdx] === 0) {
          labels[nIdx] = count;
          queue[tail++] = nIdx;
        }
      }
    }
  }

  const preview = new Float64Array(n);
  if (count > 0) {
    for (let i = 0; i < n; i++) {
      const lbl = labels[i]!;
      if (lbl > 0) {
        // Distinct mid-to-bright gray tones so every component separates visually from 0 background
        preview[i] = count === 1 ? 255 : 70 + Math.round(((lbl - 1) / (count - 1)) * 185);
      }
    }
  }

  return { count, labels, preview };
}

/**
 * Morphological convex hull using the 4 standard directional thickening templates
 * (Gonzalez & Woods) with iteration cap for interactive safety.
 */
export function morphologicalConvexHull(
  bin: Uint8Array,
  width: number,
  height: number,
  maxIterations = 24,
): { output: Uint8Array; iterations: number } {
  const templates: number[][] = [
    [1, 0, 0, 1, -1, 0, 1, 0, 0],
    [1, 1, 1, 0, -1, 0, 0, 0, 0],
    [0, 0, 1, 0, -1, 1, 0, 0, 1],
    [0, 0, 0, 0, -1, 0, 1, 1, 1],
  ];

  const accum = new Uint8Array(bin.length);
  let totalIters = 0;

  for (const t of templates) {
    let x: Uint8Array = new Uint8Array(bin);
    for (let it = 0; it < maxIterations; it++) {
      const hits = hitOrMiss3x3(x, width, height, t);
      const next = binaryUnion(x, hits);
      totalIters = Math.max(totalIters, it + 1);
      if (binaryEqual(x, next)) break;
      x = next;
    }
    for (let i = 0; i < accum.length; i++) {
      if (x[i] === 1) accum[i] = 1;
    }
  }

  return { output: accum, iterations: totalIters };
}

function buildThinningSequence(): number[][] {
  const b1 = [-1, -1, -1, 0, 1, 0, 1, 1, 1];
  const b2 = [0, -1, -1, 1, 1, -1, 1, 1, 0];
  const seq: number[][] = [];
  let r1 = b1;
  let r2 = b2;
  for (let i = 0; i < 4; i++) {
    seq.push(r1, r2);
    r1 = rotate3x3CW(r1);
    r2 = rotate3x3CW(r2);
  }
  return seq;
}

const THINNING_MASKS = buildThinningSequence();

/**
 * Iterative morphological thinning using the 8 rotated Golay L-structuring elements.
 */
export function morphologicalThinning(
  bin: Uint8Array,
  width: number,
  height: number,
  maxIterations = 20,
): { output: Uint8Array; iterations: number } {
  let cur: Uint8Array = new Uint8Array(bin);
  let iterations = 0;

  for (let it = 0; it < maxIterations; it++) {
    const prev = new Uint8Array(cur);
    for (const mask of THINNING_MASKS) {
      const hits = hitOrMiss3x3(cur, width, height, mask);
      cur = binarySubtract(cur, hits);
    }
    iterations = it + 1;
    if (binaryEqual(prev, cur)) break;
  }

  return { output: cur, iterations };
}

/**
 * Morphological thickening computed via duality: thk(A) = (thin(A^c))^c.
 */
export function morphologicalThickening(
  bin: Uint8Array,
  width: number,
  height: number,
  maxIterations = 5,
): { output: Uint8Array; iterations: number } {
  const comp = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) comp[i] = bin[i] === 1 ? 0 : 1;
  const thinned = morphologicalThinning(comp, width, height, maxIterations);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = thinned.output[i] === 1 ? 0 : 1;
  return { output: out, iterations: thinned.iterations };
}

/**
 * Morphological skeletonization:
 *   S(A) = union_{k=0}^{K} [ (A (-) kB) - ((A (-) kB) o B) ]
 */
export function morphologicalSkeleton(
  bin: Uint8Array,
  width: number,
  height: number,
  se: StructuringElement,
  maxOrder = 25,
): { output: Uint8Array; maxK: number } {
  const skel = new Uint8Array(bin.length);
  let eroded: Uint8Array = new Uint8Array(bin);
  let k = 0;

  while (k < maxOrder) {
    let anyFg = false;
    for (let i = 0; i < eroded.length; i++) {
      if (eroded[i] === 1) {
        anyFg = true;
        break;
      }
    }
    if (!anyFg) break;
    const opened = binaryOpening(eroded, width, height, se);
    const diff = binarySubtract(eroded, opened);
    for (let i = 0; i < skel.length; i++) {
      if (diff[i] === 1) skel[i] = 1;
    }
    eroded = binaryErode(eroded, width, height, se);
    k++;
  }

  return { output: skel, maxK: k };
}

/**
 * Morphological pruning: iteratively strips short endpoint spurs from a thinned/skeletonized
 * binary image using rotated endpoint hit-or-miss masks.
 */
export function morphologicalPruning(
  bin: Uint8Array,
  width: number,
  height: number,
  passes = 3,
): { output: Uint8Array; removedPixels: number } {
  const baseA = [0, -1, -1, 1, 1, -1, 0, -1, -1];
  const baseB = [-1, -1, -1, -1, 1, -1, 1, -1, -1];
  const masks: number[][] = [];
  let rA = baseA;
  let rB = baseB;
  for (let i = 0; i < 4; i++) {
    masks.push(rA, rB);
    rA = rotate3x3CW(rA);
    rB = rotate3x3CW(rB);
  }

  let cur = new Uint8Array(bin);
  let removedPixels = 0;

  for (let p = 0; p < passes; p++) {
    for (const m of masks) {
      const hits = hitOrMiss3x3(cur, width, height, m);
      for (let i = 0; i < cur.length; i++) {
        if (hits[i] === 1) {
          cur[i] = 0;
          removedPixels++;
        }
      }
    }
  }

  return { output: cur, removedPixels };
}
