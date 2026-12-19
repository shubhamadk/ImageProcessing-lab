import { computeHistogram256 } from '../image.ts';

export type TargetHistogramPreset =
  | 'uniform'
  | 'dark-skewed'
  | 'bright-skewed'
  | 'bimodal'
  | 'midtone-bell';

/**
 * Computes discrete histogram equalization lookup table and output floating-point array:
 * s_k = round(255 * sum_{j=0}^k p_r(r_j))
 */
export function histogramEqualization(plane: ArrayLike<number>): {
  raw: Float64Array;
  lut: Uint8Array;
  inHist: Uint32Array;
} {
  const n = plane.length;
  const inHist = computeHistogram256(plane);
  const lut = new Uint8Array(256);

  if (n > 0) {
    let cdf = 0;
    for (let k = 0; k < 256; k++) {
      cdf += (inHist[k] ?? 0) / n;
      lut[k] = Math.min(255, Math.max(0, Math.round(255 * cdf)));
    }
  }

  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const idx = Math.max(0, Math.min(255, Math.round(plane[i] ?? 0)));
    raw[i] = lut[idx] ?? 0;
  }

  return { raw, lut, inHist };
}

/**
 * Generates a normalized 256-bin target PDF p_z(z_k) for histogram specification.
 */
export function buildTargetPdf(preset: TargetHistogramPreset): Float64Array {
  const pdf = new Float64Array(256);
  let sum = 0;

  for (let z = 0; z < 256; z++) {
    let w = 1;
    if (preset === 'uniform') {
      w = 1;
    } else if (preset === 'dark-skewed') {
      w = Math.exp(-z / 64) + 0.05;
    } else if (preset === 'bright-skewed') {
      w = Math.exp(-(255 - z) / 64) + 0.05;
    } else if (preset === 'bimodal') {
      const g1 = Math.exp(-Math.pow(z - 55, 2) / (2 * 24 * 24));
      const g2 = Math.exp(-Math.pow(z - 200, 2) / (2 * 24 * 24));
      w = g1 + g2 + 0.02;
    } else if (preset === 'midtone-bell') {
      w = Math.exp(-Math.pow(z - 128, 2) / (2 * 40 * 40)) + 0.02;
    }
    pdf[z] = w;
    sum += w;
  }

  for (let z = 0; z < 256; z++) {
    pdf[z] = (pdf[z] ?? 0) / sum;
  }
  return pdf;
}

/**
 * Discrete histogram specification (matching) using nearest CDF mapping:
 * z_k = argmin_z |G(z) - T(r_k)|
 */
export function histogramSpecification(
  plane: ArrayLike<number>,
  preset: TargetHistogramPreset,
): { raw: Float64Array; lut: Uint8Array } {
  const n = plane.length;
  const inHist = computeHistogram256(plane);
  const targetPdf = buildTargetPdf(preset);

  const srcCdf = new Float64Array(256);
  const dstCdf = new Float64Array(256);
  let sAcc = 0;
  let dAcc = 0;

  for (let i = 0; i < 256; i++) {
    sAcc += n > 0 ? (inHist[i] ?? 0) / n : 0;
    dAcc += targetPdf[i] ?? 0;
    srcCdf[i] = sAcc;
    dstCdf[i] = dAcc;
  }

  const lut = new Uint8Array(256);
  for (let r = 0; r < 256; r++) {
    const target = srcCdf[r] ?? 0;
    let bestZ = 0;
    let bestDiff = Infinity;
    for (let z = 0; z < 256; z++) {
      const diff = Math.abs((dstCdf[z] ?? 0) - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestZ = z;
      }
    }
    lut[r] = bestZ;
  }

  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const idx = Math.max(0, Math.min(255, Math.round(plane[i] ?? 0)));
    raw[i] = lut[idx] ?? 0;
  }

  return { raw, lut };
}
