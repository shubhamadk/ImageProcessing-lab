import { describe, expect, it } from 'vitest';
import { inspectPixelForMethod } from '../src/core/inspector.ts';
import { applyGradientFilter } from '../src/core/unit2/spatial.ts';
import {
  binary01ToFloat255,
  binaryDilate,
  binaryErode,
  buildStructuringElement,
  thresholdToBinary01,
} from '../src/core/unit5/morphology.ts';
import { resolveBinaryInput } from '../src/methods/unit5/helpers.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

function toByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

describe('Pixel inspector accuracy', () => {
  it('respects structuring element shape for erosion and dilation', async () => {
    const unit5 = await loadUnitMethods(5);
    const erosion = unit5.find((m) => m.id === 'morph-erosion');
    const dilation = unit5.find((m) => m.id === 'morph-dilation');
    expect(erosion).toBeDefined();
    expect(dilation).toBeDefined();

    // Plus-shaped 3x3 image: center passes cross erosion (5/5) but fails square erosion (5/9)
    const plus = new Uint8ClampedArray([
      0, 255, 0,
      255, 255, 255,
      0, 255, 0,
    ]);
    const binPlus = thresholdToBinary01(plus, 128, false);
    const crossOut = binary01ToFloat255(binaryErode(binPlus, 3, 3, buildStructuringElement('cross', 3)));
    const squareOut = binary01ToFloat255(binaryErode(binPlus, 3, 3, buildStructuringElement('square', 3)));

    const crossInspect = inspectPixelForMethod(
      erosion!,
      plus,
      crossOut,
      3,
      3,
      1,
      1,
      { binarizeMode: 'manual', threshold: 128, invert: false, seShape: 'cross', seSize: '3' },
      'zero',
    );
    expect(crossInspect.rawResult).toBe(255);
    expect(crossInspect.steps.join(' ')).toContain('5 of 5');

    const squareInspect = inspectPixelForMethod(
      erosion!,
      plus,
      squareOut,
      3,
      3,
      1,
      1,
      { binarizeMode: 'manual', threshold: 128, invert: false, seShape: 'square', seSize: '3' },
      'zero',
    );
    expect(squareInspect.rawResult).toBe(0);
    expect(squareInspect.steps.join(' ')).toContain('5 of 9');

    // Single diagonal foreground pixel at (0,0) does not hit cross SE centered at (1,1)
    const corner = new Uint8ClampedArray([
      255, 0, 0,
      0, 0, 0,
      0, 0, 0,
    ]);
    const binCorner = thresholdToBinary01(corner, 128, false);
    const dilOut = binary01ToFloat255(binaryDilate(binCorner, 3, 3, buildStructuringElement('cross', 3)));
    const dilInspect = inspectPixelForMethod(
      dilation!,
      corner,
      dilOut,
      3,
      3,
      1,
      1,
      { binarizeMode: 'manual', threshold: 128, invert: false, seShape: 'cross', seSize: '3' },
      'zero',
    );
    expect(dilInspect.rawResult).toBe(0);
    expect(dilInspect.steps.join(' ')).toContain('0 of 5');
  });

  it('uses Otsu thresholding when binarizeMode is otsu', async () => {
    const unit5 = await loadUnitMethods(5);
    const erosion = unit5.find((m) => m.id === 'morph-erosion');
    expect(erosion).toBeDefined();

    // 5x5 bimodal image: top 2 rows = 20, bottom 3 rows = 200
    const img = new Uint8ClampedArray([
      20, 20, 20, 20, 20,
      20, 20, 20, 20, 20,
      200, 200, 200, 200, 200,
      200, 200, 200, 200, 200,
      200, 200, 200, 200, 200,
    ]);
    const params = {
      binarizeMode: 'otsu',
      threshold: 250, // decoy manual value that must be ignored
      invert: false,
      seShape: 'square',
      seSize: '3',
    };
    const { binary } = resolveBinaryInput(img, params);
    const out = binary01ToFloat255(binaryErode(binary, 5, 5, buildStructuringElement('square', 3)));

    const insp = inspectPixelForMethod(erosion!, img, out, 5, 5, 2, 3, params, 'zero');
    expect(insp.outputValue).toBe(255);
    expect(insp.rawResult).toBe(255);
    expect(insp.steps[0]).toContain('Otsu');
    expect(insp.steps[0]).not.toContain('T=250');
  });

  it('computes dual Gx/Gy magnitude for Sobel, Prewitt, and Roberts', async () => {
    const unit2 = await loadUnitMethods(2);
    const grad = unit2.find((m) => m.id === 'gradient-filter');
    expect(grad).toBeDefined();

    const img = new Uint8ClampedArray([
      10, 10, 90,
      10, 20, 100,
      10, 30, 110,
    ]);

    for (const operator of ['sobel', 'prewitt', 'roberts'] as const) {
      for (const magnitude of ['l2', 'l1'] as const) {
        const raw = applyGradientFilter(img, 3, 3, operator, magnitude, 'zero');
        const out = new Uint8ClampedArray(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = toByte(raw[i] ?? 0);

        const insp = inspectPixelForMethod(
          grad!,
          img,
          out,
          3,
          3,
          1,
          1,
          { operator, magnitude },
          'zero',
        );
        expect(insp.clippedResult).toBe(out[4]);
        expect(insp.steps.join(' ')).toContain('Gx =');
        expect(insp.steps.join(' ')).toContain('Gy =');
      }
    }

    // Saturation check: strong vertical edge under Sobel L1 clips at 255
    const step = new Uint8ClampedArray([
      0, 0, 255,
      0, 0, 255,
      0, 0, 255,
    ]);
    const rawStep = applyGradientFilter(step, 3, 3, 'sobel', 'l1', 'zero');
    const outStep = new Uint8ClampedArray(rawStep.length);
    for (let i = 0; i < rawStep.length; i++) outStep[i] = toByte(rawStep[i] ?? 0);
    const satInsp = inspectPixelForMethod(
      grad!,
      step,
      outStep,
      3,
      3,
      1,
      1,
      { operator: 'sobel', magnitude: 'l1' },
      'zero',
    );
    expect(satInsp.rawResult).toBeGreaterThan(255);
    expect(satInsp.clippedResult).toBe(255);
    expect(satInsp.steps.join(' ')).toContain('saturated');
  });
});