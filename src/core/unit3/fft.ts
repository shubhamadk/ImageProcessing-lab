export function isPowerOf2(n: number): boolean {
  return n >= 1 && (n & (n - 1)) === 0;
}

export function nextPowerOf2(n: number): number {
  let p = 1;
  while (p < n) {
    p <<= 1;
  }
  return p;
}

/**
 * In-place Radix-2 Cooley-Tukey 1-D FFT / IFFT.
 * Length of `re` and `im` must be a power of 2.
 * Forward DFT divides by 1; inverse DFT divides by N.
 */
export function fft1d(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (n <= 1) return;
  if (!isPowerOf2(n)) {
    throw new Error(`fft1d requires a power-of-2 length, got ${n}`);
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while ((j & bit) !== 0) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      const ti = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = tr;
      im[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (sign * 2 * Math.PI) / len;
    const wLenR = Math.cos(angle);
    const wLenI = Math.sin(angle);

    for (let start = 0; start < n; start += len) {
      let wR = 1;
      let wI = 0;
      for (let k = 0; k < half; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const uR = re[evenIdx]!;
        const uI = im[evenIdx]!;
        const oR = re[oddIdx]!;
        const oI = im[oddIdx]!;

        const vR = oR * wR - oI * wI;
        const vI = oR * wI + oI * wR;

        re[evenIdx] = uR + vR;
        im[evenIdx] = uI + vI;
        re[oddIdx] = uR - vR;
        im[oddIdx] = uI - vI;

        const nextWR = wR * wLenR - wI * wLenI;
        wI = wR * wLenI + wI * wLenR;
        wR = nextWR;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] = re[i]! * invN;
      im[i] = im[i]! * invN;
    }
  }
}

/**
 * Separable 2-D FFT / IFFT on row-major Float64Arrays of size width x height
 * (both dimensions must be powers of 2).
 */
export function fft2d(
  re: Float64Array,
  im: Float64Array,
  width: number,
  height: number,
  inverse = false,
): void {
  const rowRe = new Float64Array(width);
  const rowIm = new Float64Array(width);
  for (let y = 0; y < height; y++) {
    const offset = y * width;
    for (let x = 0; x < width; x++) {
      rowRe[x] = re[offset + x]!;
      rowIm[x] = im[offset + x]!;
    }
    fft1d(rowRe, rowIm, inverse);
    for (let x = 0; x < width; x++) {
      re[offset + x] = rowRe[x]!;
      im[offset + x] = rowIm[x]!;
    }
  }

  const colRe = new Float64Array(height);
  const colIm = new Float64Array(height);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const idx = y * width + x;
      colRe[y] = re[idx]!;
      colIm[y] = im[idx]!;
    }
    fft1d(colRe, colIm, inverse);
    for (let y = 0; y < height; y++) {
      const idx = y * width + x;
      re[idx] = colRe[y]!;
      im[idx] = colIm[y]!;
    }
  }
}

/**
 * Computes padded power-of-2 dimensions.
 * When `avoidWraparound` is true, dimensions are at least 2*M - 1 to match
 * textbook linear filtering padding; capped safely at 2048 for interactive speed.
 */
export function getPaddedDimensions(
  width: number,
  height: number,
  avoidWraparound: boolean,
): { paddedW: number; paddedH: number } {
  const targetW = avoidWraparound ? Math.max(width + 1, 2 * width - 1) : width;
  const targetH = avoidWraparound ? Math.max(height + 1, 2 * height - 1) : height;
  return {
    paddedW: Math.min(2048, nextPowerOf2(targetW)),
    paddedH: Math.min(2048, nextPowerOf2(targetH)),
  };
}

/**
 * Copies `plane` (width x height) into a zero-padded (paddedW x paddedH) complex
 * buffer. When `center` is true, multiplies by (-1)^(x + y) so DC shifts to
 * (paddedW / 2, paddedH / 2).
 */
export function padPlaneToComplex(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  paddedW: number,
  paddedH: number,
  center = true,
): { re: Float64Array; im: Float64Array } {
  const re = new Float64Array(paddedW * paddedH);
  const im = new Float64Array(paddedW * paddedH);
  const copyW = Math.min(width, paddedW);
  const copyH = Math.min(height, paddedH);
  for (let y = 0; y < copyH; y++) {
    for (let x = 0; x < copyW; x++) {
      const sign = center && ((x + y) & 1) === 1 ? -1 : 1;
      re[y * paddedW + x] = plane[y * width + x]! * sign;
    }
  }
  return { re, im };
}

export interface SpectrumAnalysis {
  paddedW: number;
  paddedH: number;
  logMagnitudeScaled: Float64Array;
  phaseScaled: Float64Array;
  phaseOnlySpatial: Float64Array;
  magnitudeOnlySpatial: Float64Array;
  dcMagnitude: number;
  maxLogMagnitude: number;
}

/**
 * Computes the centered 2-D FFT of a grayscale plane and extracts:
 * - log(1 + |F(u, v)|) scaled to [0, 255]
 * - phase angle(F(u, v)) in [-pi, pi] scaled to [0, 255]
 * - optional phase-only & magnitude-only reconstructions cropped to (width, height)
 */
export function analyzeSpectrum(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  padToPower2 = true,
): SpectrumAnalysis {
  const paddedW = padToPower2 ? nextPowerOf2(width) : nextPowerOf2(width);
  const paddedH = padToPower2 ? nextPowerOf2(height) : nextPowerOf2(height);
  const { re, im } = padPlaneToComplex(plane, width, height, paddedW, paddedH, true);
  fft2d(re, im, paddedW, paddedH, false);

  const n = paddedW * paddedH;
  const logMag = new Float64Array(n);
  const phase = new Float64Array(n);
  let maxLog = 0;

  for (let i = 0; i < n; i++) {
    const r = re[i]!;
    const m = im[i]!;
    const mag = Math.hypot(r, m);
    const lm = Math.log(1 + mag);
    logMag[i] = lm;
    if (lm > maxLog) maxLog = lm;
    phase[i] = Math.atan2(m, r);
  }

  const dcIdx = (paddedH >> 1) * paddedW + (paddedW >> 1);
  const dcMagnitude = Math.hypot(re[dcIdx]!, im[dcIdx]!);

  const logMagnitudeScaled = new Float64Array(width * height);
  const phaseScaled = new Float64Array(width * height);
  const invMaxLog = maxLog > 0 ? 255 / maxLog : 0;

  // Map cropped center or resampled spectrum onto (width x height) so display matches canvas dimensions.
  // Nearest-neighbor lookup preserves exact spectral peaks when paddedW == width or scales cleanly otherwise.
  for (let y = 0; y < height; y++) {
    const sy = Math.min(paddedH - 1, Math.floor((y * paddedH) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(paddedW - 1, Math.floor((x * paddedW) / width));
      const sIdx = sy * paddedW + sx;
      const dIdx = y * width + x;
      logMagnitudeScaled[dIdx] = logMag[sIdx]! * invMaxLog;
      phaseScaled[dIdx] = ((phase[sIdx]! + Math.PI) / (2 * Math.PI)) * 255;
    }
  }

  // Phase-only reconstruction (unit magnitude, original phase)
  const pRe = new Float64Array(n);
  const pIm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const mag = Math.hypot(re[i]!, im[i]!);
    if (mag > 1e-12) {
      pRe[i] = re[i]! / mag;
      pIm[i] = im[i]! / mag;
    }
  }
  fft2d(pRe, pIm, paddedW, paddedH, true);
  const phaseOnlySpatial = normalizeReconstructedReal(pRe, width, height, paddedW);

  // Magnitude-only reconstruction (zero phase)
  const mRe = new Float64Array(n);
  const mIm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    mRe[i] = Math.hypot(re[i]!, im[i]!);
  }
  fft2d(mRe, mIm, paddedW, paddedH, true);
  const magnitudeOnlySpatial = normalizeReconstructedReal(mRe, width, height, paddedW);

  return {
    paddedW,
    paddedH,
    logMagnitudeScaled,
    phaseScaled,
    phaseOnlySpatial,
    magnitudeOnlySpatial,
    dcMagnitude,
    maxLogMagnitude: maxLog,
  };
}

function normalizeReconstructedReal(
  re: Float64Array,
  width: number,
  height: number,
  paddedW: number,
): Float64Array {
  const out = new Float64Array(width * height);
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sign = ((x + y) & 1) === 1 ? -1 : 1;
      const val = re[y * paddedW + x]! * sign;
      out[y * width + x] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const span = max - min;
  if (span > 1e-12) {
    for (let i = 0; i < out.length; i++) {
      out[i] = ((out[i]! - min) / span) * 255;
    }
  } else {
    out.fill(0);
  }
  return out;
}
