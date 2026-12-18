import { describe, expect, it } from 'vitest';
import { methodById, methodPaths, methods } from './index';
import { loadRun } from './loader';
import { familyLabels } from './families';

describe('registry', () => {
  it('has at least one method and unique ids', () => {
    expect(methods.length).toBeGreaterThan(0);
    expect(methodById.size).toBe(methods.length);
  });
  it('every method has complete metadata and a runnable function', async () => {
    for (const m of methods) {
      expect(familyLabels[m.family], `family label for ${m.family}`).toBeTruthy();
      expect(m.summary, `${m.id} summary`).toBeTruthy();
      for (const p of m.params) if (p.enabledWhen) expect(m.params.some((q) => q.key === p.enabledWhen!.key), `${m.id}.${p.key} enabledWhen`).toBe(true);
      expect(m.effects.noise && m.effects.detail && m.effects.edges).toBeTruthy();
      expect(m.python && m.whenToUse && m.sideEffects && m.theoryId).toBeTruthy();
      for (const p of m.params) {
        expect(p.explain, `${m.id}.${p.key} explanation`).toBeTruthy();
        if (p.kind === 'number' || p.kind === 'int') {
          expect(p.min).toBeDefined();
          expect(p.max).toBeDefined();
          expect(Number(p.default)).toBeGreaterThanOrEqual(p.min!);
          expect(Number(p.default)).toBeLessThanOrEqual(p.max!);
        }
      }
      expect(typeof (await loadRun(m.id))).toBe('function');
    }
  });
  it('names each file after the method id, which the loader relies on', () => {
    for (const [id, path] of methodPaths) expect(path.endsWith(`/${id}.ts`), path).toBe(true);
  });
  it('rejects unknown ids', async () => {
    await expect(loadRun('nope')).rejects.toThrow(/Unknown method/);
  });
});
