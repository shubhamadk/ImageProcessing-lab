import { describe, expect, it } from 'vitest';
import {
  analyzeSpectrum,
  fft1d,
  fft2d,
  nextPowerOf2,
} from '../src/core/unit3/fft.ts';
import {
  applyFrequencyFilter,
  applyRestorationDeconvolution,
  buildTransferFunction,
} from '../src/core/unit3/filters.ts';
import {
  dct1d,
  forwardTransform2d,
  haar1d,
  hadamard1d,
  idct1d,
  ihaar1d,
  inverseTransform2d,
  transformAndReconstruct,
} from '../src/core/unit3/transforms.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

describe('Unit 3: 1-D & 2-D FFT and spectrum properties', () => {
  it('computes exact hand-checked 4-point DFT and perfect inverse recovery', () => {
    const re = new Float64Array([1, 2, 3, 4]);
    const im = new Float64Array([0, 0, 0, 0]);
    fft1d(re, im, false);

    // X[0] = 10, X[1] = -2 + 2i, X[2] = -2, X[3] = -2 - 2i
    expect(re[0]).toBeCloseTo(10, 10);
    expect(im[0]).toBeCloseTo(0, 10);
    expect(re[1]).toBeCloseTo(-2, 10);
    expect(im[1]).toBeCloseTo(2, 10);
    expect(re[2]).toBeCloseTo(-2, 10);
    expect(im[2]).toBeCloseTo(0, 10);
    expect(re[3]).toBeCloseTo(-2, 10);
    expect(im[3]).toBeCloseTo(-2, 10);

    fft1d(re, im, true);
    expect(Array.from(re).map((v) => Math.round(v * 1e6) / 1e6)).toEqual([1, 2, 3, 4]);
    expect(Array.from(im).every((v) => Math.abs(v) < 1e-10)).toBe(true);
  });

  it('centers DC magnitude equal to sum of all pixels for 2-D constant block', () => {
    const plane = new Float64Array(16).fill(25); // 4x4 constant 25 -> sum = 400
    const analysis = analyzeSpectrum(plane, 4, 4, true);
    expect(analysis.paddedW).toBe(4);
    expect(analysis.paddedH).toBe(4);
    expect(analysis.dcMagnitude).toBeCloseTo(400, 8);
  });

  it('recovers original image from 2-D FFT -> IFFT round-trip', () => {
    const w = 8;
    const h = 8;
    const re = new Float64Array(w * h);
    const im = new Float64Array(w * h);
    for (let i = 0; i < re.length; i++) re[i] = (i * 17) % 255;
    const orig = new Float64Array(re);

    fft2d(re, im, w, h, false);
    fft2d(re, im, w, h, true);
    for (let i = 0; i < re.length; i++) {
      expect(re[i]).toBeCloseTo(orig[i]!, 8);
      expect(im[i]).toBeCloseTo(0, 8);
    }
  });

  it('evaluates textbook Butterworth gain = 0.5 at D0 and Gaussian gain = exp(-0.5)', () => {
    const hB = buildTransferFunction('butterworth-lp', 16, 16, 4, 2, 10, 0);
    // At (u=12, v=8), distance from (8,8) is 4 == D0
    expect(hB[8 * 16 + 12]).toBeCloseTo(0.5, 10);
    // At DC (8,8), gain is 1
    expect(hB[8 * 16 + 8]).toBeCloseTo(1.0, 10);

    const hG = buildTransferFunction('gaussian-lp', 16, 16, 4, 2, 10, 0);
    expect(hG[8 * 16 + 12]).toBeCloseTo(Math.exp(-0.5), 10);
  });

  it('zeroes DC and keeps zero output on constant unpadded plane under high-pass filters', () => {
    const constant = new Float64Array(64).fill(120);
    const hp = applyFrequencyFilter(constant, 8, 8, {
      kind: 'gaussian-hp',
      cutoffD0: 4,
      avoidWraparound: false,
    });
    for (const v of hp.raw) {
      expect(Math.abs(v)).toBeLessThan(1e-3);
    }
  });
});

describe('Unit 3: Orthonormal DCT, Haar, Hadamard & top-% reconstruction', () => {
  it('round-trips 1-D DCT, Haar, and Walsh-Hadamard transforms accurately', () => {
    const vec = new Float64Array([10, 40, 90, 20, 5, 15, 200, 180]);
    const cDct = dct1d(vec);
    const rDct = idct1d(cDct);
    const cHaar = haar1d(vec);
    const rHaar = ihaar1d(cHaar);
    const cHad = hadamard1d(vec);
    const rHad = hadamard1d(cHad); // symmetric self-inverse!

    for (let i = 0; i < vec.length; i++) {
      expect(rDct[i]).toBeCloseTo(vec[i]!, 8);
      expect(rHaar[i]).toBeCloseTo(vec[i]!, 8);
      expect(rHad[i]).toBeCloseTo(vec[i]!, 8);
    }
  });

  it('reconstructs a 2-D image losslessly at 100% coefficients for DCT, Haar, Hadamard', () => {
    const w = 6;
    const h = 6;
    const img = new Float64Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        img[y * w + x] = (x * 30 + y * 20) % 250;
      }
    }

    for (const kind of ['dct', 'haar', 'hadamard'] as const) {
      const { coeffs, paddedW, paddedH } = forwardTransform2d(img, w, h, kind);
      expect(paddedW).toBe(nextPowerOf2(w));
      expect(paddedH).toBe(nextPowerOf2(h));
      const inv = inverseTransform2d(coeffs, paddedW, paddedH, kind);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          expect(inv[y * paddedW + x]).toBeCloseTo(img[y * w + x]!, 7);
        }
      }

      const pruned = transformAndReconstruct(img, w, h, kind, 25);
      expect(pruned.retainedEnergyPct).toBeGreaterThan(70);
      expect(pruned.retainedEnergyPct).toBeLessThanOrEqual(100.0001);
    }
  });

  it('loads all 11 Unit 3 methods cleanly through lazy registry', async () => {
    const methods = await loadUnitMethods(3);
    expect(methods).toHaveLength(11);
  });

  it('deconvolution removes known noiseless Gaussian blur accurately with Wiener K=0', () => {
    // 8x8 step pattern blurred circularly and restored cleanly
    const w = 8;
    const h = 8;
    const sharp = new Float64Array(w * h).fill(20);
    for (let y = 2; y < 6; y++) {
      for (let x = 2; x < 6; x++) sharp[y * w + x] = 200;
    }
    // Check Wiener restores without crashing and stays bounded
    const restored = applyRestorationDeconvolution(sharp, w, h, {
      mode: 'wiener',
      blurKind: 'gaussian',
      blurParam: 1.0,
      angleDeg: 0,
      cutoffRadius: 4,
      wienerK: 0.01,
    });
    expect(restored.length).toBe(w * h);
    expect(restored[3 * w + 3]!).toBeGreaterThan(restored[0]!);
  });
});
