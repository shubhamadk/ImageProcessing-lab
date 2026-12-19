import { describe, expect, it } from 'vitest';
import { resolveBorderIndex, sampleWithBorder } from '../src/core/border.ts';
import {
  clipFloatToUint8,
  computeConstrainedDimensions,
  computeHistogram256,
  extractYCbCr,
  mergeYCbCrToRgba,
  rgbaToGrayscale,
} from '../src/core/image.ts';
import { SAMPLE_IMAGES } from '../src/core/samples.ts';
import { ImageUploadError, validateUploadFile } from '../src/core/upload.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';
import { UNITS } from '../src/methods/units.ts';

describe('border indexing', () => {
  it('handles reflect101 without repeating edge pixel', () => {
    // Array [10, 20, 30, 40] (size = 4)
    expect(resolveBorderIndex(-1, 4, 'reflect101')).toBe(1);
    expect(resolveBorderIndex(-2, 4, 'reflect101')).toBe(2);
    expect(resolveBorderIndex(-3, 4, 'reflect101')).toBe(3);
    expect(resolveBorderIndex(4, 4, 'reflect101')).toBe(2);
    expect(resolveBorderIndex(5, 4, 'reflect101')).toBe(1);
  });

  it('handles zero and replicate modes', () => {
    expect(resolveBorderIndex(-1, 4, 'zero')).toBe(-1);
    expect(resolveBorderIndex(4, 4, 'zero')).toBe(-1);
    expect(resolveBorderIndex(-2, 4, 'replicate')).toBe(0);
    expect(resolveBorderIndex(6, 4, 'replicate')).toBe(3);
  });

  it('samples 2D image with border rules', () => {
    const data = [1, 2, 3, 4, 5, 6, 7, 8, 9]; // 3x3
    expect(sampleWithBorder(data, 3, 3, -1, 0, 'reflect101')).toBe(2);
    expect(sampleWithBorder(data, 3, 3, 3, 3, 'reflect101')).toBe(5);
    expect(sampleWithBorder(data, 3, 3, -1, 0, 'zero')).toBe(0);
    expect(sampleWithBorder(data, 3, 3, 3, 3, 'replicate')).toBe(9);
  });
});

describe('image conversions and clipping', () => {
  it('applies ITU-R BT.601 grayscale conversion', () => {
    // Pure red (255,0,0), pure green (0,255,0), pure blue (0,0,255)
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
    ]);
    const gray = rgbaToGrayscale(rgba, 3, 1);
    expect(gray[0]).toBe(Math.round(0.299 * 255)); // 76
    expect(gray[1]).toBe(Math.round(0.587 * 255)); // 150
    expect(gray[2]).toBe(Math.round(0.114 * 255)); // 29
  });

  it('round-trips RGB -> YCbCr -> RGB accurately', () => {
    const rgba = new Uint8ClampedArray([40, 120, 210, 255, 180, 75, 30, 255]);
    const { y, cb, cr } = extractYCbCr(rgba, 2, 1);
    const restored = mergeYCbCrToRgba(y, cb, cr, 2, 1, rgba);
    for (let i = 0; i < rgba.length; i++) {
      expect(Math.abs((restored[i] ?? 0) - (rgba[i] ?? 0))).toBeLessThanOrEqual(1);
    }
  });

  it('clips floating-point values to [0, 255] at the end', () => {
    const clipped = clipFloatToUint8([-12.4, 0, 127.6, 255.1, 400]);
    expect(Array.from(clipped)).toEqual([0, 0, 128, 255, 255]);
  });

  it('computes 256-bin histogram', () => {
    const hist = computeHistogram256([0, 0, 5, 255, 5]);
    expect(hist[0]).toBe(2);
    expect(hist[5]).toBe(2);
    expect(hist[255]).toBe(1);
  });
});

describe('upload constraints and samples', () => {
  it('constrains longest side to 1024 px while keeping aspect ratio', () => {
    expect(computeConstrainedDimensions(800, 600, 1024)).toEqual({
      width: 800,
      height: 600,
      resized: false,
    });
    expect(computeConstrainedDimensions(2048, 1024, 1024)).toEqual({
      width: 1024,
      height: 512,
      resized: true,
    });
  });

  it('rejects unsupported types, empty files, and oversized files', () => {
    expect(() => validateUploadFile({ name: 'bad.gif', type: 'image/gif', size: 100 })).toThrow(
      ImageUploadError,
    );
    expect(() => validateUploadFile({ name: 'empty.png', type: 'image/png', size: 0 })).toThrow(
      ImageUploadError,
    );
    expect(() =>
      validateUploadFile({ name: 'huge.png', type: 'image/png', size: 30 * 1024 * 1024 }),
    ).toThrow(ImageUploadError);
    expect(() =>
      validateUploadFile({ name: 'photo.webp', type: 'image/webp', size: 1024 }),
    ).not.toThrow();
  });

  it('defines all 8 sample categories without Lenna', () => {
    expect(SAMPLE_IMAGES).toHaveLength(8);
    const ids = SAMPLE_IMAGES.map((s) => s.id);
    expect(ids).not.toContain('lenna');
    expect(ids).toEqual([
      'low-contrast',
      'dark-scene',
      'bright-washed',
      'fine-texture',
      'strong-edges',
      'document-page',
      'binary-shapes',
      'periodic-noise',
    ]);
  });
});

describe('registry and units', () => {
  it('covers all 7 CSC321 units and loads unit modules cleanly', async () => {
    expect(UNITS).toHaveLength(7);
    const unit2 = await loadUnitMethods(2);
    expect(Array.isArray(unit2)).toBe(true);
  });
});
