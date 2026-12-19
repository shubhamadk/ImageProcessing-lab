import { fft1d, nextPowerOf2 } from './fft.ts';

export type OtherTransformKind = 'dct' | 'haar' | 'hadamard';

export interface TransformReconstructionResult {
  raw: Float64Array;
  spectrumPreview: Float64Array;
  keptCount: number;
  totalCount: number;
  retainedEnergyPct: number;
  paddedW: number;
  paddedH: number;
}

/**
 * Orthonormal 1-D Type-II DCT of power-of-2 length N using a 2N FFT.
 */
export function dct1d(input: Float64Array): Float64Array {
  const n = input.length;
  const out = new Float64Array(n);
  if (n <= 1) {
    if (n === 1) out[0] = input[0]!;
    return out;
  }

  const twoN = n * 2;
  const re = new Float64Array(twoN);
  const im = new Float64Array(twoN);
  for (let i = 0; i < n; i++) {
    re[i] = input[i]!;
    re[twoN - 1 - i] = input[i]!;
  }
  fft1d(re, im, false);

  const scale0 = 1 / Math.sqrt(4 * n);
  const scaleK = Math.sqrt(1 / (2 * n));
  for (let k = 0; k < n; k++) {
    const angle = (-Math.PI * k) / twoN;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const realPart = re[k]! * c - im[k]! * s;
    out[k] = realPart * (k === 0 ? scale0 : scaleK);
  }
  return out;
}

/**
 * Orthonormal 1-D Type-III Inverse DCT of power-of-2 length N using a 2N FFT.
 */
export function idct1d(coeffs: Float64Array): Float64Array {
  const n = coeffs.length;
  const out = new Float64Array(n);
  if (n <= 1) {
    if (n === 1) out[0] = coeffs[0]!;
    return out;
  }

  const twoN = n * 2;
  const re = new Float64Array(twoN);
  const im = new Float64Array(twoN);
  const scale0 = 2 * Math.sqrt(n);
  const scaleK = Math.sqrt(2 * n);

  re[0] = coeffs[0]! * scale0;
  im[0] = 0;
  for (let k = 1; k < n; k++) {
    const val = coeffs[k]! * scaleK;
    const angle = (Math.PI * k) / twoN;
    re[k] = val * Math.cos(angle);
    im[k] = val * Math.sin(angle);
    re[twoN - k] = val * Math.cos(-angle);
    im[twoN - k] = val * Math.sin(-angle);
  }
  // k = n component is 0
  fft1d(re, im, true);
  for (let i = 0; i < n; i++) {
    out[i] = re[i]!;
  }
  return out;
}

/**
 * Normalized 1-D full multi-level Haar transform (power-of-2 length).
 */
export function haar1d(input: Float64Array): Float64Array {
  const n = input.length;
  const work = new Float64Array(input);
  const temp = new Float64Array(n);
  const invSqrt2 = Math.SQRT1_2;

  for (let len = n; len >= 2; len >>= 1) {
    const half = len >> 1;
    for (let i = 0; i < half; i++) {
      const a = work[2 * i]!;
      const b = work[2 * i + 1]!;
      temp[i] = (a + b) * invSqrt2;
      temp[half + i] = (a - b) * invSqrt2;
    }
    for (let i = 0; i < len; i++) {
      work[i] = temp[i]!;
    }
  }
  return work;
}

export function ihaar1d(coeffs: Float64Array): Float64Array {
  const n = coeffs.length;
  const work = new Float64Array(coeffs);
  const temp = new Float64Array(n);
  const invSqrt2 = Math.SQRT1_2;

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    for (let i = 0; i < half; i++) {
      const avg = work[i]!;
      const diff = work[half + i]!;
      temp[2 * i] = (avg + diff) * invSqrt2;
      temp[2 * i + 1] = (avg - diff) * invSqrt2;
    }
    for (let i = 0; i < len; i++) {
      work[i] = temp[i]!;
    }
  }
  return work;
}

/**
 * Orthonormal 1-D Walsh-Hadamard transform (power-of-2 length).
 * Symmetric and self-inverse!
 */
export function hadamard1d(input: Float64Array): Float64Array {
  const n = input.length;
  const out = new Float64Array(input);
  for (let step = 1; step < n; step <<= 1) {
    const jump = step << 1;
    for (let i = 0; i < n; i += jump) {
      for (let j = 0; j < step; j++) {
        const a = out[i + j]!;
        const b = out[i + j + step]!;
        out[i + j] = a + b;
        out[i + j + step] = a - b;
      }
    }
  }
  const scale = 1 / Math.sqrt(n);
  for (let i = 0; i < n; i++) {
    out[i] = out[i]! * scale;
  }
  return out;
}

function applySeparable1d(
  data: Float64Array,
  width: number,
  height: number,
  fn1d: (vec: Float64Array) => Float64Array,
): Float64Array {
  const mid = new Float64Array(width * height);
  const row = new Float64Array(width);
  for (let y = 0; y < height; y++) {
    const off = y * width;
    for (let x = 0; x < width; x++) row[x] = data[off + x]!;
    const transformed = fn1d(row);
    for (let x = 0; x < width; x++) mid[off + x] = transformed[x]!;
  }

  const out = new Float64Array(width * height);
  const col = new Float64Array(height);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) col[y] = mid[y * width + x]!;
    const transformed = fn1d(col);
    for (let y = 0; y < height; y++) out[y * width + x] = transformed[y]!;
  }
  return out;
}

export function forwardTransform2d(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  kind: OtherTransformKind,
): { coeffs: Float64Array; paddedW: number; paddedH: number } {
  const paddedW = nextPowerOf2(width);
  const paddedH = nextPowerOf2(height);
  const padded = new Float64Array(paddedW * paddedH);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      padded[y * paddedW + x] = plane[y * width + x]!;
    }
  }
  const fn1d = kind === 'dct' ? dct1d : kind === 'haar' ? haar1d : hadamard1d;
  return {
    coeffs: applySeparable1d(padded, paddedW, paddedH, fn1d),
    paddedW,
    paddedH,
  };
}

export function inverseTransform2d(
  coeffs: Float64Array,
  paddedW: number,
  paddedH: number,
  kind: OtherTransformKind,
): Float64Array {
  const fn1d = kind === 'dct' ? idct1d : kind === 'haar' ? ihaar1d : hadamard1d;
  return applySeparable1d(coeffs, paddedW, paddedH, fn1d);
}

/**
 * Forward transforms the image, retains the largest `keepPercent`% coefficients by
 * magnitude, reconstructs via inverse transform, and computes retained signal energy.
 */
export function transformAndReconstruct(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  kind: OtherTransformKind,
  keepPercent: number,
): TransformReconstructionResult {
  const { coeffs, paddedW, paddedH } = forwardTransform2d(plane, width, height, kind);
  const totalCount = coeffs.length;
  const clampedPct = Math.max(0.5, Math.min(100, keepPercent));
  const keepCount = Math.max(1, Math.min(totalCount, Math.round((totalCount * clampedPct) / 100)));

  let totalEnergy = 0;
  for (let i = 0; i < totalCount; i++) {
    const c = coeffs[i]!;
    totalEnergy += c * c;
  }

  let threshold = 0;
  if (keepCount < totalCount) {
    const mags = new Float64Array(totalCount);
    for (let i = 0; i < totalCount; i++) {
      mags[i] = Math.abs(coeffs[i]!);
    }
    mags.sort();
    threshold = mags[totalCount - keepCount]!;
  }

  const pruned = new Float64Array(totalCount);
  let keptEnergy = 0;
  let actualKept = 0;
  for (let i = 0; i < totalCount; i++) {
    const c = coeffs[i]!;
    if (Math.abs(c) >= threshold) {
      pruned[i] = c;
      keptEnergy += c * c;
      actualKept++;
    }
  }

  const reconPadded = inverseTransform2d(pruned, paddedW, paddedH, kind);
  const raw = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      raw[y * width + x] = reconPadded[y * paddedW + x]!;
    }
  }

  // Log-magnitude preview of the kept transform coefficients scaled to [0, 255]
  const spectrumPreview = new Float64Array(width * height);
  let maxLog = 0;
  for (let i = 0; i < pruned.length; i++) {
    const lm = Math.log(1 + Math.abs(pruned[i]!));
    if (lm > maxLog) maxLog = lm;
  }
  const invMax = maxLog > 0 ? 255 / maxLog : 0;
  for (let y = 0; y < height; y++) {
    const sy = Math.min(paddedH - 1, Math.floor((y * paddedH) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(paddedW - 1, Math.floor((x * paddedW) / width));
      spectrumPreview[y * width + x] = Math.log(1 + Math.abs(pruned[sy * paddedW + sx]!)) * invMax;
    }
  }

  return {
    raw,
    spectrumPreview,
    keptCount: actualKept,
    totalCount,
    retainedEnergyPct: totalEnergy > 0 ? (keptEnergy / totalEnergy) * 100 : 100,
    paddedW,
    paddedH,
  };
}
