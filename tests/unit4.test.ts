import { describe, expect, it } from 'vitest';
import { inspectPixelForMethod } from '../src/core/inspector.ts';
import { applyDegradationModel, applyRestorationDeconvolution } from '../src/core/unit3/filters.ts';
import {
  analyzeHuffmanCoding,
  igsEncodeDecode,
  runLengthEncodeDecode,
} from '../src/core/unit4/compression.ts';
import {
  applyRestorationFilter,
  estimateNoiseFromFlatStrips,
} from '../src/core/unit4/restoration.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

describe('Unit 4: Spatial restoration filters (hand-checked 3x3 kernels)', () => {
  it('computes geometric mean, harmonic mean, contraharmonic Q=1 & Q=-1, midpoint, and alpha-trimmed', () => {
    // 3x3 image with salt spike 255 at center and 10 everywhere else
    const plane = new Float64Array([
      10, 10, 10,
      10, 255, 10,
      10, 10, 10,
    ]);

    const geom = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'geometric-mean');
    // (10^8 * 255)^(1/9) ~= 14.33
    expect(geom[4]).toBeCloseTo(Math.pow(Math.pow(10, 8) * 255, 1 / 9), 5);

    const harm = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'harmonic-mean');
    // 9 / (8/10 + 1/255) ~= 11.195
    expect(harm[4]).toBeCloseTo(9 / (0.8 + 1 / 255), 5);

    const contraNeg = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'contraharmonic-mean', -1);
    // Q = -1 equals harmonic mean!
    expect(contraNeg[4]).toBeCloseTo(harm[4]!, 5);

    const contraPos = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'contraharmonic-mean', 1);
    // (8*100 + 255^2) / (8*10 + 255) ~= 196.49 (amplifies wrong-sign salt spike)
    expect(contraPos[4]).toBeCloseTo((800 + 255 * 255) / 335, 5);

    const mid = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'midpoint');
    expect(mid[4]).toBeCloseTo((10 + 255) / 2, 5);

    const alpha = applyRestorationFilter(plane, 3, 3, 3, 'replicate', 'alpha-trimmed', 2);
    // Drops one lowest (10) and one highest (255), leaves seven 10s -> 10.0!
    expect(alpha[4]).toBeCloseTo(10, 8);
  });

  it('estimates noise sigma from flat patches cleanly', () => {
    // 16x16 flat image = 100 everywhere except small variation on border
    const w = 16;
    const h = 16;
    const flat = new Float64Array(w * h).fill(100);
    for (let i = 0; i < flat.length; i++) {
      flat[i] = 100 + (i % 2 === 0 ? 5 : -5);
    }
    const est = estimateNoiseFromFlatStrips(flat, w, h, 8);
    expect(est.meanIntensity).toBeCloseTo(100, 5);
    expect(est.estimatedSigma).toBeCloseTo(5, 5);
  });

  it('inspector produces sorted neighbourhood and arithmetic steps for alpha-trimmed mean', async () => {
    const methods = await loadUnitMethods(4);
    expect(methods).toHaveLength(14);
    const alphaMethod = methods.find((m) => m.id === 'alpha-trimmed-mean')!;
    const plane = new Float64Array([10, 10, 10, 10, 250, 10, 10, 10, 10]);
    const out = applyRestorationFilter(plane, 3, 3, 3, 'reflect101', 'alpha-trimmed', 2);
    const info = inspectPixelForMethod(alphaMethod, plane, out, 3, 3, 1, 1, { size: '3', trimD: 2 }, 'reflect101');
    expect(info.sortedValues).toHaveLength(9);
    expect(info.clippedResult).toBe(10);
    expect(info.steps.some((s) => s.includes('Drop 1 lowest and 1 highest'))).toBe(true);
  });

  it('degradation + Wiener improves heavily blurred signal over raw degraded observation', () => {
    const w = 16;
    const h = 16;
    const clean = new Float64Array(w * h).fill(20);
    for (let y = 4; y < 12; y++) {
      for (let x = 4; x < 12; x++) clean[y * w + x] = 220;
    }
    const blurred = applyDegradationModel(clean, w, h, 'gaussian', 1.8, 0, 0, 42);
    const restored = applyRestorationDeconvolution(blurred, w, h, {
      mode: 'wiener',
      blurKind: 'gaussian',
      blurParam: 1.8,
      angleDeg: 0,
      cutoffRadius: 8,
      wienerK: 0.001,
    });
    const mseBlurred = blurred.reduce((acc, v, i) => acc + (v - clean[i]!) ** 2, 0) / clean.length;
    const mseRestored = restored.reduce((acc, v, i) => acc + (v - clean[i]!) ** 2, 0) / clean.length;
    expect(mseRestored).toBeLessThan(mseBlurred);
  });
});

describe('Unit 4: Compression (Huffman, RLE, IGS)', () => {
  it('computes exact Shannon entropy, Huffman average length, CR, and redundancy', () => {
    // Textbook distribution: 4x sym 0 (p=0.5), 2x sym 10 (p=0.25), 1x sym 20 (p=0.125), 1x sym 30 (p=0.125)
    const plane = new Float64Array([0, 0, 0, 0, 10, 10, 20, 30]);
    const huff = analyzeHuffmanCoding(plane);
    expect(huff.entropy).toBeCloseTo(1.75, 10);
    expect(huff.averageLength).toBeCloseTo(1.75, 10);
    expect(huff.compressionRatio).toBeCloseTo(8 / 1.75, 8);
    expect(huff.redundancy).toBeCloseTo(1 - 1.75 / 8, 8);
  });

  it('losslessly round-trips scanline RLE on flat strips', () => {
    const plane = new Float64Array([50, 50, 50, 50, 200, 200, 200, 200]);
    const rle = runLengthEncodeDecode(plane, 1);
    expect(rle.runs).toEqual([
      { value: 50, count: 4 },
      { value: 200, count: 4 },
    ]);
    expect(rle.originalBytes).toBe(8);
    expect(rle.encodedBytes).toBe(4);
    expect(rle.compressionRatio).toBe(2);
    expect(Array.from(rle.decoded)).toEqual([50, 50, 50, 50, 200, 200, 200, 200]);
  });

  it('performs classic Gonzalez & Woods IGS carry sum and 4-bit quantization', () => {
    // 108 (prev=0 -> 108, q=96, carry=12)
    // 108 (sum=120, q=112, carry=8)
    // 250 (>=240 -> no carry added, sum=250, q=240, lower bits=10)
    // 100 (sum=100+10=110, q=6*16=96)
    const plane = new Float64Array([108, 108, 250, 100]);
    const igs = igsEncodeDecode(plane, 4, 1, 'carry-sum');
    expect(igs.bitsPerPixel).toBe(4);
    expect(igs.compressionRatio).toBe(2);
    expect(Array.from(igs.output)).toEqual([96, 112, 240, 96]);
  });
});
