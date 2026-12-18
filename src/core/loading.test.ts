import { describe, expect, it } from 'vitest';
import { fitWithin, MAX_FILE_BYTES, validateFile } from './loading';

describe('fitWithin', () => {
  it('does not enlarge small images', () => {
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480, scaled: false });
  });
  it('scales the longest side to 1024 and keeps the ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768, scaled: true });
    expect(fitWithin(3000, 4000)).toEqual({ width: 768, height: 1024, scaled: true });
  });
  it('never returns a zero side', () => {
    expect(fitWithin(100000, 10).height).toBe(1);
  });
});

describe('validateFile', () => {
  it('accepts PNG, JPEG and WebP', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) expect(validateFile({ type, size: 1000 })).toBeNull();
  });
  it('rejects other types, empty files and huge files', () => {
    expect(validateFile({ type: 'image/gif', size: 10 })).toMatch(/not supported/);
    expect(validateFile({ type: 'application/pdf', size: 10 })).toMatch(/not supported/);
    expect(validateFile({ type: 'image/png', size: 0 })).toMatch(/empty/);
    expect(validateFile({ type: 'image/png', size: MAX_FILE_BYTES + 1 })).toMatch(/40 MB/);
  });
});
