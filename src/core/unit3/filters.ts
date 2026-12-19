import { fft2d, getPaddedDimensions, nextPowerOf2, padPlaneToComplex } from './fft.ts';

export type FrequencyFilterKind =
  | 'ideal-lp'
  | 'butterworth-lp'
  | 'gaussian-lp'
  | 'ideal-hp'
  | 'butterworth-hp'
  | 'gaussian-hp'
  | 'band-reject-ideal'
  | 'band-reject-butterworth'
  | 'band-reject-gaussian'
  | 'band-pass-ideal'
  | 'band-pass-butterworth'
  | 'band-pass-gaussian'
  | 'laplacian';

export interface FrequencyFilterOptions {
  kind: FrequencyFilterKind;
  cutoffD0?: number;
  orderN?: number;
  bandwidthW?: number;
  avoidWraparound?: boolean;
  highBoostOffset?: number;
  laplacianSharpenAmount?: number;
}

export interface FrequencyFilterResult {
  raw: Float64Array;
  paddedW: number;
  paddedH: number;
  dcAttenuation: number;
  cutoffScaled: number;
}

/**
 * Evaluates a real symmetric frequency-domain transfer function H(u, v) centered at (P/2, Q/2).
 */
export function buildTransferFunction(
  kind: FrequencyFilterKind,
  paddedW: number,
  paddedH: number,
  d0: number,
  orderN = 2,
  bandwidthW = 20,
  highBoostOffset = 0,
): Float64Array {
  const h = new Float64Array(paddedW * paddedH);
  const cu = paddedW / 2;
  const cv = paddedH / 2;
  const safeD0 = Math.max(0.5, d0);
  const safeW = Math.max(1, bandwidthW);
  const maxD2 = cu * cu + cv * cv;

  for (let v = 0; v < paddedH; v++) {
    const dv = v - cv;
    for (let u = 0; u < paddedW; u++) {
      const du = u - cu;
      const d2 = du * du + dv * dv;
      const d = Math.sqrt(d2);
      let val = 1;

      switch (kind) {
        case 'ideal-lp':
          val = d <= safeD0 ? 1 : 0;
          break;
        case 'butterworth-lp':
          val = 1 / (1 + Math.pow(d / safeD0, 2 * orderN));
          break;
        case 'gaussian-lp':
          val = Math.exp(-d2 / (2 * safeD0 * safeD0));
          break;
        case 'ideal-hp':
          val = (d <= safeD0 ? 0 : 1) + highBoostOffset;
          break;
        case 'butterworth-hp':
          val =
            (d === 0 ? 0 : 1 / (1 + Math.pow(safeD0 / d, 2 * orderN))) +
            highBoostOffset;
          break;
        case 'gaussian-hp':
          val = 1 - Math.exp(-d2 / (2 * safeD0 * safeD0)) + highBoostOffset;
          break;
        case 'band-reject-ideal':
          val = d >= safeD0 - safeW / 2 && d <= safeD0 + safeW / 2 ? 0 : 1;
          break;
        case 'band-reject-butterworth': {
          const denom = d2 - safeD0 * safeD0;
          val =
            Math.abs(denom) < 1e-12
              ? 0
              : 1 / (1 + Math.pow((d * safeW) / denom, 2 * orderN));
          break;
        }
        case 'band-reject-gaussian': {
          const term = d === 0 ? 0 : (d2 - safeD0 * safeD0) / (d * safeW);
          val = 1 - Math.exp(-(term * term));
          break;
        }
        case 'band-pass-ideal':
          val = d >= safeD0 - safeW / 2 && d <= safeD0 + safeW / 2 ? 1 : 0;
          break;
        case 'band-pass-butterworth': {
          const denom = d2 - safeD0 * safeD0;
          const br =
            Math.abs(denom) < 1e-12
              ? 0
              : 1 / (1 + Math.pow((d * safeW) / denom, 2 * orderN));
          val = 1 - br;
          break;
        }
        case 'band-pass-gaussian': {
          const term = d === 0 ? 0 : (d2 - safeD0 * safeD0) / (d * safeW);
          val = Math.exp(-(term * term));
          break;
        }
        case 'laplacian':
          // Normalized to [-1, 0] for display/sharpening invariance to image size;
          // mathematically proportional to -4 * pi^2 * D(u,v)^2.
          val = maxD2 > 0 ? -(d2 / maxD2) : 0;
          break;
      }

      h[v * paddedW + u] = val;
    }
  }

  return h;
}

/**
 * Applies a frequency-domain filter via zero-padding, (-1)^(x+y) centering,
 * 2-D FFT, transfer multiplication, 2-D IFFT, uncentering, and cropping.
 */
export function applyFrequencyFilter(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  options: FrequencyFilterOptions,
): FrequencyFilterResult {
  const avoidWraparound = options.avoidWraparound ?? true;
  const { paddedW, paddedH } = getPaddedDimensions(width, height, avoidWraparound);
  // Scale cutoff proportionally when padded so D0 in image-pixel frequency units feels consistent
  const padScale = paddedW / Math.max(1, width);
  const cutoffScaled = (options.cutoffD0 ?? 30) * padScale;
  const bandwidthScaled = (options.bandwidthW ?? 20) * padScale;

  const { re, im } = padPlaneToComplex(plane, width, height, paddedW, paddedH, true);
  fft2d(re, im, paddedW, paddedH, false);

  const transfer = buildTransferFunction(
    options.kind,
    paddedW,
    paddedH,
    cutoffScaled,
    options.orderN ?? 2,
    bandwidthScaled,
    options.highBoostOffset ?? 0,
  );

  for (let i = 0; i < re.length; i++) {
    const hVal = transfer[i]!;
    re[i] = re[i]! * hVal;
    im[i] = im[i]! * hVal;
  }

  fft2d(re, im, paddedW, paddedH, true);

  const raw = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sign = ((x + y) & 1) === 1 ? -1 : 1;
      raw[y * width + x] = re[y * paddedW + x]! * sign;
    }
  }

  if (options.kind === 'laplacian') {
    // Normalize Laplacian response against max(|laplacian|) so sharpening constant c behaves reliably
    const sharpenAmount = options.laplacianSharpenAmount ?? 1;
    if (sharpenAmount > 0) {
      let maxAbs = 0;
      for (let i = 0; i < raw.length; i++) {
        const a = Math.abs(raw[i]!);
        if (a > maxAbs) maxAbs = a;
      }
      const scale = maxAbs > 1e-12 ? 255 / maxAbs : 0;
      for (let i = 0; i < raw.length; i++) {
        // Because H(u,v) = -D^2, raw[i] has the sign of del^2 f, and subtracting del^2 f sharpens edges
        raw[i] = plane[i]! - sharpenAmount * raw[i]! * scale;
      }
    }
  }

  const dcIdx = (paddedH >> 1) * paddedW + (paddedW >> 1);
  return {
    raw,
    paddedW,
    paddedH,
    dcAttenuation: transfer[dcIdx]!,
    cutoffScaled,
  };
}

export type BlurModelKind = 'gaussian' | 'motion';

/**
 * Generates an uncentered frequency-domain PSF H(u, v) on a padded grid,
 * returning complex arrays hRe, hIm normalized so H(0,0) = 1.
 */
export function buildPsfSpectrum(
  kind: BlurModelKind,
  paddedW: number,
  paddedH: number,
  blurParam: number,
  angleDeg = 0,
): { hRe: Float64Array; hIm: Float64Array } {
  const n = paddedW * paddedH;
  const hRe = new Float64Array(n);
  const hIm = new Float64Array(n);

  if (kind === 'gaussian') {
    const sigma = Math.max(0.4, blurParam);
    const radius = Math.min(Math.floor(Math.min(paddedW, paddedH) / 4), Math.ceil(3 * sigma));
    let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const w = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
        const wx = ((dx % paddedW) + paddedW) % paddedW;
        const wy = ((dy % paddedH) + paddedH) % paddedH;
        hRe[wy * paddedW + wx] = w;
        sum += w;
      }
    }
    if (sum > 0) {
      for (let i = 0; i < n; i++) hRe[i] = hRe[i]! / sum;
    }
  } else {
    // Discrete line motion blur kernel sampled along angleDeg
    const len = Math.max(1, Math.round(blurParam));
    const rad = (angleDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const samples = len * 2 + 1;
    let sum = 0;
    for (let s = 0; s < samples; s++) {
      const t = (s / (samples - 1) - 0.5) * len;
      const dx = Math.round(t * cosA);
      const dy = Math.round(t * sinA);
      const wx = ((dx % paddedW) + paddedW) % paddedW;
      const wy = ((dy % paddedH) + paddedH) % paddedH;
      hRe[wy * paddedW + wx] = (hRe[wy * paddedW + wx] ?? 0) + 1;
      sum += 1;
    }
    if (sum > 0) {
      for (let i = 0; i < n; i++) hRe[i] = hRe[i]! / sum;
    }
  }

  fft2d(hRe, hIm, paddedW, paddedH, false);
  return { hRe, hIm };
}

/**
 * Circular convolution blur + optional additive Gaussian noise (for Unit 4 degradation demo).
 */
export function applyDegradationModel(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  blurKind: BlurModelKind,
  blurParam: number,
  angleDeg: number,
  noiseSigma: number,
  seed: number,
): Float64Array {
  const paddedW = nextPowerOf2(width);
  const paddedH = nextPowerOf2(height);
  const { re, im } = padPlaneToComplex(plane, width, height, paddedW, paddedH, false);
  fft2d(re, im, paddedW, paddedH, false);
  const { hRe, hIm } = buildPsfSpectrum(blurKind, paddedW, paddedH, blurParam, angleDeg);

  for (let i = 0; i < re.length; i++) {
    const gr = re[i]!;
    const gi = im[i]!;
    const hr = hRe[i]!;
    const hi = hIm[i]!;
    re[i] = gr * hr - gi * hi;
    im[i] = gr * hi + gi * hr;
  }

  fft2d(re, im, paddedW, paddedH, true);

  let state = seed >>> 0 || 1;
  const nextRand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nextGauss = () => {
    const u1 = Math.max(1e-12, nextRand());
    const u2 = nextRand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const noise = noiseSigma > 0 ? nextGauss() * noiseSigma : 0;
      out[y * width + x] = re[y * paddedW + x]! + noise;
    }
  }
  return out;
}

/**
 * Radially-limited Inverse Filter or Wiener Filter assuming a known PSF.
 * Input `plane` can either be already-degraded (assumed PSF matches) or clean
 * when `simulateBlurFirst` is enabled for interactive experimentation.
 */
export function applyRestorationDeconvolution(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  options: {
    mode: 'inverse' | 'wiener';
    blurKind: BlurModelKind;
    blurParam: number;
    angleDeg: number;
    cutoffRadius: number;
    wienerK: number;
    epsilon?: number;
  },
): Float64Array {
  const paddedW = nextPowerOf2(width);
  const paddedH = nextPowerOf2(height);
  const { re, im } = padPlaneToComplex(plane, width, height, paddedW, paddedH, false);
  fft2d(re, im, paddedW, paddedH, false);

  const { hRe, hIm } = buildPsfSpectrum(
    options.blurKind,
    paddedW,
    paddedH,
    options.blurParam,
    options.angleDeg,
  );

  const eps = options.epsilon ?? 1e-3;
  const rLimit = options.cutoffRadius;
  const k = Math.max(0, options.wienerK);

  for (let v = 0; v < paddedH; v++) {
    const sv = v <= paddedH / 2 ? v : v - paddedH;
    for (let u = 0; u < paddedW; u++) {
      const su = u <= paddedW / 2 ? u : u - paddedW;
      const d = Math.hypot(su, sv);
      const idx = v * paddedW + u;
      const gr = re[idx]!;
      const gi = im[idx]!;
      const hr = hRe[idx]!;
      const hi = hIm[idx]!;
      const mag2 = hr * hr + hi * hi;

      if (options.mode === 'inverse') {
        if (d > rLimit) {
          // Beyond cutoff radius, keep G(u,v) attenuated smoothly or leave untouched
          re[idx] = gr;
          im[idx] = gi;
        } else if (mag2 < eps * eps) {
          re[idx] = 0;
          im[idx] = 0;
        } else {
          // F = G / H = (G * conj(H)) / |H|^2
          re[idx] = (gr * hr + gi * hi) / mag2;
          im[idx] = (gi * hr - gr * hi) / mag2;
        }
      } else {
        // Wiener: F = [conj(H) / (|H|^2 + K)] * G
        const denom = mag2 + k;
        if (denom < 1e-12) {
          re[idx] = 0;
          im[idx] = 0;
        } else {
          re[idx] = (gr * hr + gi * hi) / denom;
          im[idx] = (gi * hr - gr * hi) / denom;
        }
      }
    }
  }

  fft2d(re, im, paddedW, paddedH, true);

  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[y * width + x] = re[y * paddedW + x]!;
    }
  }
  return out;
}

/**
 * Maps signed floating-point transform/filter responses into displayable [0, 255] bytes.
 */
export function scaleRawToUint8(
  raw: Float64Array,
  mode: 'clip' | 'abs-scale' | 'shift-scale' | 'min-max',
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(raw.length);
  if (mode === 'clip') {
    for (let i = 0; i < raw.length; i++) {
      const v = Math.round(raw[i]!);
      out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return out;
  }

  if (mode === 'abs-scale') {
    let maxAbs = 0;
    for (let i = 0; i < raw.length; i++) {
      const a = Math.abs(raw[i]!);
      if (a > maxAbs) maxAbs = a;
    }
    const scale = maxAbs > 1e-12 ? 255 / maxAbs : 0;
    for (let i = 0; i < raw.length; i++) {
      out[i] = Math.min(255, Math.round(Math.abs(raw[i]!) * scale));
    }
    return out;
  }

  if (mode === 'shift-scale') {
    let maxAbs = 0;
    for (let i = 0; i < raw.length; i++) {
      const a = Math.abs(raw[i]!);
      if (a > maxAbs) maxAbs = a;
    }
    const scale = maxAbs > 127 ? 127 / maxAbs : 1;
    for (let i = 0; i < raw.length; i++) {
      const v = Math.round(128 + raw[i]! * scale);
      out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return out;
  }

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i]!;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min;
  if (span > 1e-12) {
    for (let i = 0; i < raw.length; i++) {
      out[i] = Math.round(((raw[i]! - min) / span) * 255);
    }
  }
  return out;
}
