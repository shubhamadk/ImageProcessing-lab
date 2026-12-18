/** Checks numbers that theory pages state in prose against the real code and the real sample images. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { huffman } from '../core/coding';
import { filterFrequency } from '../core/fft';
import { bandTransfer } from '../core/freqfilters';

const root = join(__dirname, '..', '..');

describe('theory claims', () => {
  it('the Huffman worked example lists the codes that the code produces', () => {
    const page = readFileSync(join(__dirname, 'unit4/huffman-coding.mdx'), 'utf8');
    const rows = [...page.matchAll(/^\| (a\d) \| [\d.]+ \| `([01]+)` \|/gm)].map((m) => [m[1], m[2]]);
    expect(rows).toHaveLength(6);
    const h = huffman([['a1', 40], ['a2', 30], ['a3', 10], ['a4', 10], ['a5', 6], ['a6', 4]].map(([symbol, weight]) => ({ symbol: symbol as string, weight: weight as number })));
    for (const [s, code] of rows) expect(h.codes[s], s).toBe(code);
    expect(h.averageLength).toBeCloseTo(2.2, 10);
  });

  it('the band-reject example removes the first stripe pattern of the periodic-noise sample and leaves the second', () => {
    const png = PNG.sync.read(readFileSync(join(root, 'public/samples/periodic-noise.png')));
    const { width: w, height: h } = png;
    const gray = Float32Array.from({ length: w * h }, (_, i) => png.data[i * 4]);
    // amplitude of a stripe pattern with u cycles per pixel across and v down
    const amp = (img: Float32Array, u: number, v: number) => {
      let s = 0, c = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ph = 2 * Math.PI * (u * x + v * y);
        s += img[y * w + x] * Math.sin(ph);
        c += img[y * w + x] * Math.cos(ph);
      }
      return (2 / (w * h)) * Math.hypot(s, c);
    };
    const stripe1 = (img: Float32Array) => amp(img, 0.09, 0.03);
    const stripe2 = (img: Float32Array) => amp(img, 0.02, 0.12);
    const { image, P, Q } = filterFrequency(gray, w, h, bandTransfer('gaussian', 'reject', 97, 12));
    expect([P, Q]).toEqual([1024, 1024]);
    // the spikes lie at radius √((0.09·1024)² + (0.03·1024)²) ≈ 97 and √((0.02·1024)² + (0.12·1024)²) ≈ 125
    expect(Math.hypot(0.09 * 1024, 0.03 * 1024)).toBeCloseTo(97.1, 0);
    expect(Math.hypot(0.02 * 1024, 0.12 * 1024)).toBeCloseTo(124.6, 0);
    expect(stripe1(image)).toBeLessThan(0.2 * stripe1(gray));
    expect(stripe2(image)).toBeGreaterThan(0.7 * stripe2(gray));
  });
});
