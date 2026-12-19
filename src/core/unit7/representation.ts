import { computeHistogram256 } from '../image.ts';

/**
 * Computes circular first difference of a 4- or 8-direction Freeman chain code.
 */
export function chainCodeFirstDifference(code: readonly number[], base: 4 | 8 = 4): number[] {
  const n = code.length;
  if (n === 0) return [];
  const diff: number[] = [];
  for (let i = 0; i < n; i++) {
    const cur = code[i]!;
    const prev = code[(i - 1 + n) % n]!;
    diff.push((cur - prev + base) % base);
  }
  return diff;
}

/**
 * Computes the rotation- and start-point-normalized shape number (minimum-magnitude
 * cyclic rotation of the first difference).
 */
export function computeShapeNumber(code: readonly number[], base: 4 | 8 = 4): number[] {
  const diff = chainCodeFirstDifference(code, base);
  const n = diff.length;
  if (n <= 1) return diff;
  let bestStart = 0;
  for (let s = 1; s < n; s++) {
    for (let k = 0; k < n; k++) {
      const a = diff[(s + k) % n]!;
      const b = diff[(bestStart + k) % n]!;
      if (a < b) {
        bestStart = s;
        break;
      }
      if (a > b) break;
    }
  }
  const result: number[] = [];
  for (let k = 0; k < n; k++) {
    result.push(diff[(bestStart + k) % n]!);
  }
  return result;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/**
 * Traces the outer boundary of the largest foreground object in a binary image
 * using Moore-neighbor contour tracing (returns ordered boundary points).
 */
export function traceLargestBoundary(
  bin: Uint8Array,
  width: number,
  height: number,
): Point2D[] {
  let startX = -1;
  let startY = -1;
  for (let y = 0; y < height && startX < 0; y++) {
    for (let x = 0; x < width; x++) {
      if (bin[y * width + x] === 1) {
        startX = x;
        startY = y;
        break;
      }
    }
  }
  if (startX < 0) return [];

  // 8-direction clockwise offsets starting from West (index 0)
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const boundary: Point2D[] = [{ x: startX, y: startY }];
  let cx = startX;
  let cy = startY;
  let backDir = 0;
  const maxSteps = Math.min(8000, width * height);

  for (let step = 0; step < maxSteps; step++) {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const dir = (backDir + 1 + k) % 8;
      const nx = cx + dx[dir]!;
      const ny = cy + dy[dir]!;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height && bin[ny * width + nx] === 1) {
        cx = nx;
        cy = ny;
        backDir = (dir + 4) % 8;
        if (cx === startX && cy === startY && step > 0) {
          return boundary;
        }
        boundary.push({ x: cx, y: cy });
        found = true;
        break;
      }
    }
    if (!found) break;
  }

  return boundary;
}

/**
 * Converts an ordered boundary into a Freeman chain code (8-directional or 4-directional).
 */
export function boundaryToChainCode(points: readonly Point2D[], base: 4 | 8 = 8): number[] {
  const code: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx === 0 && dy === 0) continue;

    if (base === 8) {
      if (dx === 1 && dy === 0) code.push(0);
      else if (dx === 1 && dy === -1) code.push(1);
      else if (dx === 0 && dy === -1) code.push(2);
      else if (dx === -1 && dy === -1) code.push(3);
      else if (dx === -1 && dy === 0) code.push(4);
      else if (dx === -1 && dy === 1) code.push(5);
      else if (dx === 0 && dy === 1) code.push(6);
      else if (dx === 1 && dy === 1) code.push(7);
    } else {
      if (dx > 0 && Math.abs(dx) >= Math.abs(dy)) code.push(0);
      else if (dy < 0 && Math.abs(dy) >= Math.abs(dx)) code.push(1);
      else if (dx < 0 && Math.abs(dx) >= Math.abs(dy)) code.push(2);
      else code.push(3);
    }
  }
  return code;
}

/**
 * Reconstructs a smoothed closed boundary using the lowest `keepCount` complex
 * Fourier descriptors (1-D DFT of s(k) = x(k) + j*y(k)).
 */
export function reconstructFourierDescriptors(
  points: readonly Point2D[],
  keepHarmonics: number,
): Point2D[] {
  const kTotal = points.length;
  if (kTotal < 4) return [...points];

  // Downsample long boundaries slightly so direct DFT stays instantaneous in browser
  const step = Math.max(1, Math.floor(kTotal / 180));
  const sampled: Point2D[] = [];
  for (let i = 0; i < kTotal; i += step) sampled.push(points[i]!);
  const n = sampled.length;

  const re = new Float64Array(n);
  const im = new Float64Array(n);

  for (let u = 0; u < n; u++) {
    let sr = 0;
    let si = 0;
    for (let k = 0; k < n; k++) {
      const angle = (-2 * Math.PI * u * k) / n;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const px = sampled[k]!.x;
      const py = sampled[k]!.y;
      sr += px * c - py * s;
      si += px * s + py * c;
    }
    re[u] = sr / n;
    im[u] = si / n;
  }

  // Zero out high-frequency harmonics beyond keepHarmonics symmetrically
  const halfKeep = Math.max(1, Math.min(Math.floor(n / 2), keepHarmonics));
  for (let u = halfKeep + 1; u < n - halfKeep; u++) {
    re[u] = 0;
    im[u] = 0;
  }

  const out: Point2D[] = [];
  for (let k = 0; k < n; k++) {
    let xr = 0;
    let yi = 0;
    for (let u = 0; u < n; u++) {
      if (re[u] === 0 && im[u] === 0) continue;
      const angle = (2 * Math.PI * u * k) / n;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      xr += re[u]! * c - im[u]! * s;
      yi += re[u]! * s + im[u]! * c;
    }
    out.push({ x: xr, y: yi });
  }
  return out;
}

/**
 * Statistical texture descriptors from normalized gray-level histogram (Gonzalez & Woods).
 */
export function computeTextureMeasures(plane: ArrayLike<number>): {
  mean: number;
  stdDev: number;
  smoothnessR: number;
  thirdMoment: number;
  uniformity: number;
  entropy: number;
} {
  const hist = computeHistogram256(plane);
  const n = plane.length || 1;
  let mean = 0;
  for (let i = 0; i < 256; i++) {
    mean += i * (hist[i]! / n);
  }
  let variance = 0;
  let thirdMoment = 0;
  let uniformity = 0;
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    const p = hist[i]! / n;
    if (p === 0) continue;
    const d = i - mean;
    variance += d * d * p;
    thirdMoment += d * d * d * p;
    uniformity += p * p;
    entropy -= p * Math.log2(p);
  }
  const normVar = variance / (255 * 255);
  const smoothnessR = 1 - 1 / (1 + normVar);

  return {
    mean,
    stdDev: Math.sqrt(variance),
    smoothnessR,
    thirdMoment: thirdMoment / (255 * 255 * 255),
    uniformity,
    entropy,
  };
}

/**
 * Regional shape descriptors on a binary foreground mask.
 */
export function computeRegionalDescriptors(
  bin: Uint8Array,
  width: number,
  height: number,
): {
  area: number;
  perimeter: number;
  compactness: number;
  centroidX: number;
  centroidY: number;
  bboxWidth: number;
  bboxHeight: number;
  aspectRatio: number;
} {
  let area = 0;
  let sumX = 0;
  let sumY = 0;
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let perimeter = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (bin[y * width + x] !== 1) continue;
      area++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const isBorder =
        x === 0 ||
        x === width - 1 ||
        y === 0 ||
        y === height - 1 ||
        bin[y * width + (x - 1)] === 0 ||
        bin[y * width + (x + 1)] === 0 ||
        bin[(y - 1) * width + x] === 0 ||
        bin[(y + 1) * width + x] === 0;
      if (isBorder) perimeter++;
    }
  }

  const bboxWidth = area > 0 ? maxX - minX + 1 : 0;
  const bboxHeight = area > 0 ? maxY - minY + 1 : 0;
  return {
    area,
    perimeter,
    compactness: area > 0 ? (perimeter * perimeter) / area : 0,
    centroidX: area > 0 ? sumX / area : 0,
    centroidY: area > 0 ? sumY / area : 0,
    bboxWidth,
    bboxHeight,
    aspectRatio: bboxHeight > 0 ? bboxWidth / bboxHeight : 0,
  };
}

/**
 * Simple minimum-distance classifier demo separating pixels into Dark / Mid / Bright
 * prototype classes using Euclidean distance to intensity prototypes.
 */
export function applyMinimumDistanceClassification(
  plane: ArrayLike<number>,
  prototypes: readonly number[],
): Float64Array {
  const out = new Float64Array(plane.length);
  for (let i = 0; i < plane.length; i++) {
    const v = plane[i] ?? 0;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let k = 0; k < prototypes.length; k++) {
      const d = Math.abs(v - prototypes[k]!);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = k;
      }
    }
    out[i] = prototypes[bestIdx]!;
  }
  return out;
}

/**
 * Minimal single-layer perceptron linear classifier demo over (x/W, y/H, intensity/255).
 */
export function applyPerceptronClassifier(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  wIntensity: number,
  wX: number,
  bias: number,
): Float64Array {
  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const xn = x / Math.max(1, width - 1) - 0.5;
      const vn = (plane[i] ?? 0) / 255 - 0.5;
      const net = wIntensity * vn + wX * xn + bias;
      out[i] = net >= 0 ? 255 : 0;
    }
  }
  return out;
}
