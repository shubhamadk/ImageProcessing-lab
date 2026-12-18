import type { RunFn, TraceFn } from './types';

// Only the worker imports this file. Each algorithm becomes its own chunk, fetched the first time that method runs.
const runModules = import.meta.glob<RunFn>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'run' });
const traceModules = import.meta.glob<TraceFn | undefined>(['./unit*/*.ts', '!./unit*/*.test.ts'], { import: 'trace' });

const find = <T,>(modules: Record<string, () => Promise<T>>, id: string) =>
  Object.entries(modules).find(([path]) => path.endsWith(`/${id}.ts`))?.[1];

/** Method files are named after their ids, so the id is enough to find the file. */
export async function loadRun(id: string): Promise<RunFn> {
  const loader = find(runModules, id);
  if (!loader) throw new Error(`Unknown method: ${id}`);
  return loader();
}

/** The pixel-inspector arithmetic for a method, or undefined when it has none. */
export async function loadTrace(id: string): Promise<TraceFn | undefined> {
  const loader = find(traceModules, id);
  return loader ? loader() : undefined;
}
