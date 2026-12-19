import { describe, expect, it } from 'vitest';
import {
  binaryClosing,
  binaryDilate,
  binaryErode,
  binaryOpening,
  binarySubtract,
  buildHitOrMissPreset,
  buildStructuringElement,
  extractConnectedComponents,
  fillHoles,
  hitOrMiss3x3,
  morphologicalBoundary,
  morphologicalSkeleton,
} from '../src/core/unit5/morphology.ts';
import { loadUnitMethods } from '../src/methods/registry.ts';

describe('Unit 5: Binary morphology on hand-checked matrices', () => {
  it('erodes and dilates a 3x3 solid square inside a 5x5 grid with a 3x3 square SE', () => {
    const a = new Uint8Array([
      0, 0, 0, 0, 0,
      0, 1, 1, 1, 0,
      0, 1, 1, 1, 0,
      0, 1, 1, 1, 0,
      0, 0, 0, 0, 0,
    ]);
    const se = buildStructuringElement('square', 3);

    const eroded = binaryErode(a, 5, 5, se);
    expect(Array.from(eroded)).toEqual([
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 1, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ]);

    const dilated = binaryDilate(a, 5, 5, se);
    expect(dilated.every((v) => v === 1)).toBe(true);

    const boundary = morphologicalBoundary(a, 5, 5, se);
    expect(boundary.reduce((s, v) => s + v, 0)).toBe(8);
  });

  it('removes an isolated speck via opening and fills an interior pinhole via closing', () => {
    const se = buildStructuringElement('square', 3);
    const withSpeck = new Uint8Array([
      1, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 1, 1, 1,
      0, 0, 1, 1, 1,
      0, 0, 1, 1, 1,
    ]);
    const opened = binaryOpening(withSpeck, 5, 5, se);
    expect(opened[0]).toBe(0);
    expect(opened[18]).toBe(1);

    const withHole = new Uint8Array([
      1, 1, 1, 1, 1,
      1, 1, 1, 1, 1,
      1, 1, 0, 1, 1,
      1, 1, 1, 1, 1,
      1, 1, 1, 1, 1,
    ]);
    const closed = binaryClosing(withHole, 5, 5, se);
    expect(closed[12]).toBe(1);
  });

  it('detects isolated foreground pixel via hit-or-miss and fills holes via fillHoles', () => {
    const bin = new Uint8Array([
      0, 0, 0, 0, 0,
      0, 1, 1, 1, 0,
      0, 1, 0, 1, 0,
      0, 1, 1, 1, 0,
      0, 0, 0, 0, 0,
    ]);
    const filled = fillHoles(bin, 5, 5, 4);
    expect(filled.filledPixels).toBe(1);
    expect(filled.output[12]).toBe(1);

    const speck = new Uint8Array([
      0, 0, 0,
      0, 1, 0,
      0, 0, 0,
    ]);
    const hm = hitOrMiss3x3(speck, 3, 3, buildHitOrMissPreset('isolated-fg'));
    expect(hm[4]).toBe(1);
  });

  it('counts 4-connected vs 8-connected components accurately', () => {
    const diag = new Uint8Array([
      1, 0, 0,
      0, 1, 0,
      0, 0, 1,
    ]);
    expect(extractConnectedComponents(diag, 3, 3, 4).count).toBe(3);
    expect(extractConnectedComponents(diag, 3, 3, 8).count).toBe(1);
  });

  it('computes skeleton and loads all 16 Unit 5 methods cleanly', async () => {
    const sq = new Uint8Array(25).fill(1);
    const se = buildStructuringElement('cross', 3);
    const skel = morphologicalSkeleton(sq, 5, 5, se, 10);
    expect(skel.maxK).toBeGreaterThan(0);

    const methods = await loadUnitMethods(5);
    expect(methods).toHaveLength(16);
  });

  it('computes the morphological gradient and both top-hat differences', () => {
    const a = new Uint8Array([
      1, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0,
      0, 0, 1, 1, 1, 0, 0,
      0, 0, 1, 0, 1, 0, 0,
      0, 0, 1, 1, 1, 0, 0,
      0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0,
    ]);
    const se = buildStructuringElement('square', 3);

    const dilated = binaryDilate(a, 7, 7, se);
    const eroded = binaryErode(a, 7, 7, se);
    const gradient = binarySubtract(dilated, eroded);

    for (let i = 0; i < gradient.length; i++) {
      expect(gradient[i]).toBe(dilated[i]! - eroded[i]!);
    }

    const opened = binaryOpening(a, 7, 7, se);
    const whiteTophat = binarySubtract(a, opened);
    expect(whiteTophat[0]).toBe(1);

    const closed = binaryClosing(a, 7, 7, se);
    const blackTophat = binarySubtract(closed, a);
    expect(blackTophat[24]).toBe(1);
  });

  it('registers the three restored Unit 5 methods', async () => {
    const methods = await loadUnitMethods(5);
    const ids = methods.map((method) => method.id);

    expect(ids).toContain('morph-gradient');
    expect(ids).toContain('morph-white-tophat');
    expect(ids).toContain('morph-black-tophat');
  });});
