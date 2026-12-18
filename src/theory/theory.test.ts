import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { methodById, methods } from '../methods';
import { samples } from '../data/samples';
import { glossary } from './glossary';
import { availableTheory, theoryEntries } from './index';

const root = __dirname;
const files = (dir: string) => readdirSync(join(root, dir)).filter((f) => f.endsWith('.mdx')).map((f) => `${dir}/${f.slice(0, -4)}`);
const onDisk = [...files('unit2'), ...files('unit3'), ...files('unit4'), ...files('unit5'), ...files('unit6'), ...files('compare')].sort();
const text = (id: string) => readFileSync(join(root, `${id}.mdx`), 'utf8');

const sections = [
  'The idea in plain words', 'A picture to look at', 'Definition and formula', 'A worked example',
  'Effect on noise, detail and edges', 'When to use it, and common mistakes', 'Python code', 'Try it in the lab',
];

describe('theory pages', () => {
  it('the index lists exactly the MDX files on disk', () => {
    expect(theoryEntries.map((e) => e.id).sort()).toEqual(onDisk);
  });
  it('every topic page has the eight sections in order and a title', () => {
    for (const e of theoryEntries.filter((x) => x.kind === 'topic')) {
      const t = text(e.id);
      expect(t.startsWith('# '), `${e.id} title`).toBe(true);
      const headings = [...t.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
      expect(headings, e.id).toEqual(sections);
      expect(t).toMatch(/```python/);
      expect(t).toMatch(/<TryIt /);
      for (const v of t.matchAll(/<TryIt view="([^"]+)"/g)) expect(['noise', 'coding']).toContain(v[1]);
    }
  });
  it('every method points at a theory page that exists', () => {
    for (const m of methods) expect(availableTheory.has(m.theoryId), `${m.id} → ${m.theoryId}`).toBe(true);
  });
  it('every “Try it” button names a real method and real settings', () => {
    for (const e of theoryEntries) {
      for (const m of text(e.id).matchAll(/<TryIt method="([^"]+)"(?: params=\{\{([^}]*)\}\})?/g)) {
        const meta = methodById.get(m[1]);
        expect(meta, `${e.id}: method ${m[1]}`).toBeTruthy();
        for (const k of (m[2] ?? '').matchAll(/(\w+):/g)) expect(meta!.params.some((p) => p.key === k[1]), `${e.id}: ${m[1]}.${k[1]}`).toBe(true);
      }
    }
  });
  it('every “Try it” button that names a sample names a real one', () => {
    const ids = new Set(samples.map((x) => x.id));
    for (const e of theoryEntries) for (const m of text(e.id).matchAll(/<TryIt[^>]*sample="([^"]+)"/g)) expect(ids.has(m[1]), `${e.id}: ${m[1]}`).toBe(true);
  });
  it('transfer-curve figures name real methods', () => {
    for (const e of theoryEntries) for (const m of text(e.id).matchAll(/<TransferCurve method="([^"]+)"/g)) expect(methodById.has(m[1]), `${e.id}: ${m[1]}`).toBe(true);
  });
  it('glossary terms are unique and defined', () => {
    expect(new Set(glossary.map((g) => g.term)).size).toBe(glossary.length);
    for (const g of glossary) expect(g.definition.length).toBeGreaterThan(20);
  });
});
