import { familyOrder } from './families';
import type { MethodMeta } from './types';

// Metadata only. The main page imports this file, and the bundler drops each method's `run` from the main bundle
// because nothing on this side uses it. Algorithms are loaded by loader.ts, which only the worker imports.
const metaModules = import.meta.glob<MethodMeta>(['./unit*/*.ts', '!./unit*/*.test.ts'], { eager: true, import: 'meta' });

const rank = (family: string) => {
  const i = familyOrder.indexOf(family);
  return i < 0 ? 99 : i;
};

export const methods: MethodMeta[] = Object.values(metaModules).sort(
  (a, b) => a.unit - b.unit || rank(a.family) - rank(b.family) || 0,
);

export const methodById = new Map(methods.map((m) => [m.id, m]));

/** File path of each method, by id. A method's file name must equal its id (checked by a test). */
export const methodPaths = new Map(Object.entries(metaModules).map(([path, meta]) => [meta.id, path]));

export function methodsInFamily(family: string): MethodMeta[] {
  return methods.filter((m) => m.family === family);
}

/** Families that have at least one method, in display order. */
export const families: string[] = familyOrder.filter((f) => methods.some((m) => m.family === f));
