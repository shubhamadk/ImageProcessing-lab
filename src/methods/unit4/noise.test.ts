import { describe, expect, it } from 'vitest';
import type { Params, RunFn, TraceFn } from '../types';

const modules = import.meta.glob<RunFn>(['./noise-*.ts', '!./*.test.ts'], { import: 'run', eager: true });
const traces = import.meta.glob<TraceFn>(['./noise-*.ts', '!./*.test.ts'], { import: 'trace', eager: true });
import type { BorderMode } from '../../core/image';
const ctx: { border: BorderMode; levels: number } = { border: 'reflect101', levels: 256 };
const base = new Float32Array(32 * 32).fill(128);
const run = (id: string, p: Params, src = base) => modules[`./${id}.ts`](src, 32, 32, p, ctx).image;

describe('noise methods', () => {
  const ids = Object.keys(modules).map((p) => p.slice(2, -3));
  it('there are seven models', () => expect(ids).toHaveLength(7));
  it('the same seed gives the same noise, a different seed does not', () => {
    const p = { mean: 0, sigma: 25, seed: 3 };
    expect(Array.from(run('noise-gaussian', p))).toEqual(Array.from(run('noise-gaussian', p)));
    expect(Array.from(run('noise-gaussian', p))).not.toEqual(Array.from(run('noise-gaussian', { ...p, seed: 4 })));
  });
  it('outputs stay within 0..255', () => {
    const out = run('noise-gaussian', { mean: 0, sigma: 80, seed: 1 });
    expect(Math.min(...out)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...out)).toBeLessThanOrEqual(255);
  });
  it('zero-strength settings leave the image alone', () => {
    expect(new Set(run('noise-periodic', { amplitude: 0, u0: 5, v0: 0, seed: 1 }))).toEqual(new Set([128]));
    expect(new Set(run('noise-salt-pepper', { ps: 0, pp: 0, seed: 1 }))).toEqual(new Set([128]));
  });
  it('salt and pepper only produce 0, 128 and 255', () => {
    expect(new Set(run('noise-salt-pepper', { ps: 0.2, pp: 0.2, seed: 2 }))).toEqual(new Set([0, 128, 255]));
  });
  it('exponential, Rayleigh and Erlang noise only brighten', () => {
    expect(Math.min(...run('noise-exponential', { a: 0.04, seed: 1 }))).toBeGreaterThanOrEqual(128);
    expect(Math.min(...run('noise-rayleigh', { a: 0, b: 1500, seed: 1 }))).toBeGreaterThanOrEqual(128);
    expect(Math.min(...run('noise-erlang', { a: 0.2, b: 4, seed: 1 }))).toBeGreaterThanOrEqual(128);
  });
  it('periodic noise with u₀ = 8 and A = 20 matches the sine at a hand-checked pixel', () => {
    // x = 2 of 32: sin(2π · 8 · 2 / 32) = sin(π) ≈ 0; x = 1: sin(π/2) = 1 → +20
    const out = run('noise-periodic', { amplitude: 20, u0: 8, v0: 0, seed: 1 });
    expect(out[1]).toBe(148);
    expect(out[2]).toBe(128);
  });
  it('inspector traces agree with the results', () => {
    const ps: Record<string, Params> = {
      'noise-gaussian': { mean: 0, sigma: 25, seed: 5 }, 'noise-uniform': { a: -40, b: 40, seed: 5 }, 'noise-rayleigh': { a: 0, b: 1500, seed: 5 },
      'noise-exponential': { a: 0.04, seed: 5 }, 'noise-erlang': { a: 0.2, b: 4, seed: 5 }, 'noise-periodic': { amplitude: 30, u0: 24, v0: 3, seed: 5 },
      'noise-salt-pepper': { ps: 0.1, pp: 0.1, seed: 5 },
    };
    for (const id of ids) {
      const out = run(id, ps[id]);
      for (const [x, y] of [[0, 0], [5, 7], [31, 31]]) {
        const t = traces[`./${id}.ts`](base, 32, 32, x, y, ps[id], ctx);
        expect(Math.min(255, Math.max(0, Math.round(t.raw)))).toBe(out[y * 32 + x]);
      }
    }
  });
});
