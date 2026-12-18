import { describe, expect, it } from 'vitest';
import fx from '../../tests/fixtures/unit3.json';
import { compression, entropy, huffman, igsQuantize, plainQuantize, rleBits, rleDecode, rleEncode } from './coding';
import { cropImage, fft1d, fft2, fftShift, filterFrequency, isPow2, nextPow2, padImage, signedFreq, spectrumOf } from './fft';
import { bandReject, lowpass, passValue } from './freqfilters';
import { alphaTrimmed, contraharmonic, reduceGeometric, reduceHarmonic, reduceMidpoint } from './restoration';
import { dct1d, haar1d, hadamard1d, idct1d, keepLargest, transform2d } from './transforms';

const f64 = (a: number[]) => Float64Array.from(a);
const maxDiff = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

describe('FFT', () => {
  it('sizes', () => {
    expect([1, 2, 6, 512].map(isPow2)).toEqual([true, true, false, true]);
    expect([1, 5, 8, 9, 600].map(nextPow2)).toEqual([1, 8, 8, 16, 1024]);
    expect([0, 3, 4, 7].map((k) => signedFreq(k, 8))).toEqual([0, 3, -4, -1]);
  });
  it('a unit impulse has a flat spectrum; a constant has only a DC term', () => {
    const re = f64([1, 0, 0, 0, 0, 0, 0, 0]), im = new Float64Array(8);
    fft1d(re, im);
    expect(Array.from(re)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    const c = f64(Array(8).fill(3)), ci = new Float64Array(8);
    fft1d(c, ci);
    expect(c[0]).toBeCloseTo(24, 10);
    expect(Math.max(...Array.from(c).slice(1).map(Math.abs))).toBeLessThan(1e-12);
  });
  it('hand-checked 4-point DFT of [1, 2, 3, 4] = [10, −2+2i, −2, −2−2i]', () => {
    const re = f64([1, 2, 3, 4]), im = new Float64Array(4);
    fft1d(re, im);
    expect(Array.from(re).map((v) => Math.round(v * 1e9) / 1e9)).toEqual([10, -2, -2, -2]);
    expect(Array.from(im).map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0, 2, 0, -2]);
  });
  it('inverse restores the input', () => {
    const x = f64([5, -2, 7, 1, 0, 9, 3, 3]);
    const re = Float64Array.from(x), im = new Float64Array(8);
    fft1d(re, im);
    fft1d(re, im, true);
    expect(maxDiff(re, x)).toBeLessThan(1e-12);
  });
  it('2-D transform matches NumPy fft2', () => {
    const { w, h, data, re: er, im: ei } = fx.fft;
    const re = f64(data), im = new Float64Array(w * h);
    fft2(re, im, w, h);
    expect(maxDiff(re, er)).toBeLessThan(1e-8);
    expect(maxDiff(im, ei)).toBeLessThan(1e-8);
  });
  it('rejects lengths that are not powers of two', () => {
    expect(() => fft1d(new Float64Array(6), new Float64Array(6))).toThrow();
  });
  it('padding and cropping', () => {
    const p = padImage([1, 2, 3, 4], 2, 2, 4, 4, 'zero');
    expect(Array.from(p)).toEqual([1, 2, 0, 0, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(Array.from(cropImage(p, 4, 2, 2))).toEqual([1, 2, 3, 4]);
    expect(Array.from(padImage([1, 2, 3, 4], 2, 2, 3, 3, 'replicate'))).toEqual([1, 2, 2, 3, 4, 4, 3, 4, 4]);
  });
  it('fftShift puts DC in the middle', () => {
    const a = new Float32Array(16); a[0] = 7;
    expect(fftShift(a, 4, 4)[2 * 4 + 2]).toBe(7);
  });
  it('spectrum of a constant image: DC at the centre and nothing elsewhere', () => {
    const s = spectrumOf(Array(16).fill(10), 4, 4);
    expect(s.logMagnitude[2 * 4 + 2]).toBeCloseTo(Math.log(1 + 160), 6);
    expect(s.logMagnitude[0]).toBeCloseTo(0, 6);
  });
  it('a cosine shows as two spikes', () => {
    const w = 16, h = 16;
    const img = Array.from({ length: w * h }, (_, i) => Math.cos((2 * Math.PI * 3 * (i % w)) / w));
    const s = spectrumOf(img, w, h);
    const peaks = Array.from(s.logMagnitude).map((v, i) => [v, i] as const).filter(([v]) => v > 3).map(([, i]) => [i % w, Math.floor(i / w)]);
    expect(peaks).toEqual([[5, 8], [11, 8]]); // centre (8, 8) ± 3 columns
  });
});

describe('frequency filters match a NumPy implementation of the same formulas', () => {
  const { w, h, data, cases } = fx.freq;
  const img = Float32Array.from(data);
  const D0 = 6;
  const profiles = ['ideal', 'butterworth', 'gaussian'] as const;
  for (const prof of profiles) {
    for (const pass of ['low', 'high'] as const) {
      it(`${prof} ${pass}-pass`, () => {
        const { image } = filterFrequency(img, w, h, (u, v) => passValue(prof, pass, Math.hypot(u, v), D0, 2));
        expect(maxDiff(image, (cases as any)[`${prof}_${pass}`].expected)).toBeLessThan(1e-3);
      });
    }
    it(`${prof} band-reject`, () => {
      const { image } = filterFrequency(img, w, h, (u, v) => bandReject(prof, Math.hypot(u, v), 8, 4, 2));
      expect(maxDiff(image, (cases as any)[`bandreject_${prof}`].expected)).toBeLessThan(1e-3);
    });
  }
  it('profile values at hand-checked distances', () => {
    expect(lowpass('ideal', 5, 5)).toBe(1);
    expect(lowpass('ideal', 5.01, 5)).toBe(0);
    expect(lowpass('butterworth', 5, 5)).toBe(0.5); // always 1/2 at the cutoff
    expect(lowpass('gaussian', 5, 5)).toBeCloseTo(Math.exp(-0.5), 12);
    expect(passValue('gaussian', 'high', 0, 5)).toBe(0); // a high-pass removes the average
    expect(bandReject('ideal', 8, 8, 4)).toBe(0);
    expect(bandReject('ideal', 10, 8, 4)).toBe(0); // the band is D0 ± W/2 = 6 … 10
    expect(bandReject('ideal', 10.5, 8, 4)).toBe(1);
    expect(bandReject('ideal', 5.5, 8, 4)).toBe(1);
  });
  it('a low-pass keeps the mean of the image; the padded size is reported', () => {
    const out = filterFrequency(img, w, h, (u, v) => (u === 0 && v === 0 ? 1 : 0));
    const mean = img.reduce((a, b) => a + b, 0) / img.length;
    // keeping only the DC term of the padded image gives mean · (w·h)/(P·Q)
    expect(out.image[0]).toBeCloseTo((mean * w * h) / (out.P * out.Q), 4);
    expect([out.P, out.Q]).toEqual([32, 32]);
  });
  it('ideal low-pass with a small cutoff shows ringing: values leave the 0..255 range', () => {
    const step = Float32Array.from({ length: 32 * 32 }, (_, i) => ((i % 32) < 16 ? 0 : 255));
    const { image } = filterFrequency(step, 32, 32, (u, v) => passValue('ideal', 'low', Math.hypot(u, v), 6));
    expect(Math.max(...image)).toBeGreaterThan(255);
    expect(Math.min(...image)).toBeLessThan(0);
    const gauss = filterFrequency(step, 32, 32, (u, v) => passValue('gaussian', 'low', Math.hypot(u, v), 6)).image;
    expect(Math.max(...gauss)).toBeLessThanOrEqual(255.0001); // a Gaussian profile does not ring
    expect(Math.min(...gauss)).toBeGreaterThanOrEqual(-0.0001);
  });
});

describe('transforms', () => {
  it('DCT matches SciPy (1-D and 2-D) and inverts exactly', () => {
    const { x, X } = fx.dct1d;
    expect(maxDiff(dct1d(f64(x)), X)).toBeLessThan(1e-9);
    expect(maxDiff(idct1d(f64(X)), x)).toBeLessThan(1e-9);
    const { w, h, data, X: X2 } = fx.dct2d;
    const c = transform2d(f64(data), w, h, 'dct');
    expect(maxDiff(c, X2)).toBeLessThan(1e-8);
    expect(maxDiff(transform2d(c, w, h, 'dct', true), data)).toBeLessThan(1e-8);
  });
  it('DCT of a constant vector has only a DC term, √N · c', () => {
    const X = dct1d(f64([5, 5, 5, 5]));
    expect(X[0]).toBeCloseTo(10, 10);
    expect(Math.abs(X[1]) + Math.abs(X[2]) + Math.abs(X[3])).toBeLessThan(1e-12);
  });
  it('Hadamard matches SciPy, hand-checks and is its own inverse', () => {
    expect(maxDiff(hadamard1d(f64(fx.hadamard1d.x)), fx.hadamard1d.X)).toBeLessThan(1e-9);
    expect(Array.from(hadamard1d(f64([1, 0, 1, 0])))).toEqual([1, 1, 0, 0]); // [2, 2, 0, 0] / √4
    expect(maxDiff(hadamard1d(hadamard1d(f64([3, 1, 4, 1, 5, 9, 2, 6]))), [3, 1, 4, 1, 5, 9, 2, 6])).toBeLessThan(1e-12);
  });
  it('Haar: hand-checked pair, energy preserved, exact inverse', () => {
    const h = haar1d(f64([1, 3]));
    expect(h[0]).toBeCloseTo(4 / Math.SQRT2, 12);
    expect(h[1]).toBeCloseTo(-2 / Math.SQRT2, 12);
    const x = f64([4, 6, 10, 12, 8, 6, 5, 5]);
    const t = haar1d(x);
    expect(t.reduce((a, b) => a + b * b, 0)).toBeCloseTo(x.reduce((a, b) => a + b * b, 0), 9);
    expect(maxDiff(haar1d(t, true), x)).toBeLessThan(1e-12);
    expect(t[0]).toBeCloseTo(x.reduce((a, b) => a + b, 0) / Math.sqrt(8), 12); // the first coefficient is the scaled sum
  });
  it('2-D Haar and Hadamard invert', () => {
    const d = Float64Array.from({ length: 64 }, (_, i) => (i * 29) % 251);
    for (const kind of ['haar', 'hadamard'] as const) {
      const c = transform2d(d, 8, 8, kind);
      expect(maxDiff(transform2d(c, 8, 8, kind, true), d)).toBeLessThan(1e-9);
    }
  });
  it('keepLargest keeps exactly k coefficients and the biggest ones', () => {
    const c = f64([1, -9, 3, 7, -2, 0, 5, -4]);
    expect(keepLargest(c, 3)).toBe(3);
    expect(Array.from(c)).toEqual([0, -9, 0, 7, 0, 0, 5, 0]);
    const ties = f64([2, 2, 2, 2]);
    expect(keepLargest(ties, 2)).toBe(2);
    expect(ties.filter((v) => v !== 0)).toHaveLength(2);
  });
});

describe('restoration filters', () => {
  const win = (...v: number[]) => Float32Array.from(v);
  it('geometric mean of 2, 8 is 4; any zero gives 0', () => {
    expect(reduceGeometric(win(2, 8))).toBeCloseTo(4, 12);
    expect(reduceGeometric(win(2, 0, 8))).toBe(0);
  });
  it('harmonic mean of 1, 2, 4 is 3 / (1 + 1/2 + 1/4) = 12/7; a zero gives 0', () => {
    expect(reduceHarmonic(win(1, 2, 4))).toBeCloseTo(12 / 7, 12);
    expect(reduceHarmonic(win(1, 0, 4))).toBe(0);
  });
  it('contraharmonic: Q = 0 is the mean, Q = −1 the harmonic mean, Q = 1 is Σv² / Σv', () => {
    expect(contraharmonic(0)(win(10, 20, 60))).toBe(30);
    expect(contraharmonic(-1)(win(1, 2, 4))).toBeCloseTo(12 / 7, 9);
    expect(contraharmonic(1)(win(10, 20, 60))).toBeCloseTo((100 + 400 + 3600) / 90, 9);
  });
  it('contraharmonic Q > 0 removes pepper, Q < 0 removes salt', () => {
    const pepper = win(100, 100, 0, 100, 100, 100, 100, 100, 100);
    const salt = win(100, 100, 255, 100, 100, 100, 100, 100, 100);
    expect(contraharmonic(1.5)(pepper)).toBeCloseTo(100, 6); // the zero adds nothing to either sum
    expect(contraharmonic(-1.5)(salt)).toBeLessThan(110); // the 255 barely counts
    expect(contraharmonic(-1.5)(pepper)).toBe(0); // a negative order cannot handle pepper
  });
  it('contraharmonic copes with large orders and all-zero windows', () => {
    expect(Number.isFinite(contraharmonic(8)(win(255, 254, 253)))).toBe(true);
    expect(contraharmonic(2)(win(0, 0, 0))).toBe(0);
  });
  it('midpoint and alpha-trimmed mean (sorted windows)', () => {
    expect(reduceMidpoint(win(1, 5, 9))).toBe(5);
    const w9 = win(1, 2, 3, 4, 5, 6, 7, 8, 100);
    expect(alphaTrimmed(0)(w9)).toBeCloseTo(136 / 9, 9); // plain mean
    expect(alphaTrimmed(2)(w9)).toBeCloseTo((2 + 3 + 4 + 5 + 6 + 7 + 8) / 7, 9); // drops 1 and 100
    expect(alphaTrimmed(8)(w9)).toBe(5); // all but the median removed
  });
});

describe('coding', () => {
  it('entropy: fair coin 1 bit, four equal symbols 2 bits, certain symbol 0', () => {
    expect(entropy([1, 1])).toBe(1);
    expect(entropy([5, 5, 5, 5])).toBe(2);
    expect(entropy([7, 0])).toBe(0);
  });
  it('Huffman on the textbook source a1…a6 gives average length 2.2 bits (entropy 2.14)', () => {
    const r = huffman([['a1', 0.4], ['a2', 0.3], ['a3', 0.1], ['a4', 0.1], ['a5', 0.06], ['a6', 0.04]].map(([symbol, weight]) => ({ symbol: symbol as string, weight: weight as number })));
    expect(r.averageLength).toBeCloseTo(2.2, 10);
    expect(r.entropy).toBeCloseTo(2.14, 2);
    const len = (k: string) => r.codes[k].length;
    expect([len('a1'), len('a2')]).toEqual([1, 2]);
    // ties between equal weights allow several equally short codes, so check optimality instead of one assignment:
    expect(Object.values(r.codes).reduce((a, c) => a + 2 ** -c.length, 0)).toBe(1); // a complete prefix code
    expect(r.averageLength).toBeLessThan(r.entropy + 1);
    expect(r.averageLength).toBeGreaterThanOrEqual(r.entropy);
    expect(r.reductions).toHaveLength(5);
    expect(r.reductions[0].map((e) => e.label)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
  });
  it('Huffman codes are prefix-free and optimal for simple cases', () => {
    const r = huffman([{ symbol: 'a', weight: 1 }, { symbol: 'b', weight: 1 }, { symbol: 'c', weight: 2 }]);
    const codes = Object.values(r.codes);
    for (const a of codes) for (const b of codes) if (a !== b) expect(b.startsWith(a)).toBe(false);
    expect(r.averageLength).toBe(1.5);
    expect(huffman([{ symbol: 'x', weight: 5 }]).codes).toEqual({ x: '0' });
    expect(huffman([]).averageLength).toBe(0);
  });
  it('compression ratio and redundancy', () => {
    const { ratio, redundancy } = compression(8, 2);
    expect(ratio).toBe(4);
    expect(redundancy).toBe(0.75);
  });
  it('run-length coding round-trips, respects row ends, and counts bits', () => {
    const d = [0, 0, 0, 1, 1, 0, 0, 0, 0];
    expect(rleEncode(d)).toEqual([{ value: 0, count: 3 }, { value: 1, count: 2 }, { value: 0, count: 4 }]);
    expect(rleEncode(d, 3).map((r) => r.count)).toEqual([3, 2, 1, 3]);
    expect(rleDecode(rleEncode(d, 3))).toEqual(d);
    expect(rleBits(rleEncode(d), 1, 4)).toBe(15);
  });
  it('IGS reproduces the textbook example and the SciPy-independent fixture', () => {
    expect(Array.from(igsQuantize(fx.coding.igs_in, 4))).toEqual(fx.coding.igs_out_4bit);
    expect(Array.from(plainQuantize(fx.coding.igs_in, 4))).toEqual([6, 8, 8, 15, 10]);
  });
});
