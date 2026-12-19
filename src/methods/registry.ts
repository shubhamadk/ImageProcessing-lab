import type { FamilyId, MethodDefinition, ParamValue, UnitId } from './types.ts';

type UnitLoader = () => Promise<readonly MethodDefinition[]>;

const unitLoaders: Record<UnitId, UnitLoader> = {
  1: async () => (await import('./unit1/index.ts')).UNIT1_METHODS,
  2: async () => (await import('./unit2/index.ts')).UNIT2_METHODS,
  3: async () => (await import('./unit3/index.ts')).UNIT3_METHODS,
  4: async () => (await import('./unit4/index.ts')).UNIT4_METHODS,
  5: async () => (await import('./unit5/index.ts')).UNIT5_METHODS,
  6: async () => (await import('./unit6/index.ts')).UNIT6_METHODS,
  7: async () => (await import('./unit7/index.ts')).UNIT7_METHODS,
};

const unitCache = new Map<UnitId, readonly MethodDefinition[]>();

/**
 * Loads all implemented methods for a single unit on demand and caches them.
 */
export async function loadUnitMethods(unit: UnitId): Promise<readonly MethodDefinition[]> {
  const cached = unitCache.get(unit);
  if (cached) {
    return cached;
  }
  const loaded = await unitLoaders[unit]();
  unitCache.set(unit, loaded);
  return loaded;
}

/**
 * Loads all currently implemented methods across all units.
 */
export async function loadAllImplementedMethods(): Promise<readonly MethodDefinition[]> {
  const unitIds: UnitId[] = [1, 2, 3, 4, 5, 6, 7];
  const lists = await Promise.all(unitIds.map((u) => loadUnitMethods(u)));
  return lists.flat();
}

export async function getMethodById(id: string): Promise<MethodDefinition | undefined> {
  const all = await loadAllImplementedMethods();
  return all.find((m) => m.id === id);
}

export async function getMethodsByFamily(
  family: FamilyId,
): Promise<readonly MethodDefinition[]> {
  const all = await loadAllImplementedMethods();
  return all.filter((m) => m.family === family);
}

export function getDefaultParams(method: MethodDefinition): Record<string, ParamValue> {
  const params: Record<string, ParamValue> = {};
  for (const spec of method.parameters) {
    params[spec.key] = spec.default;
  }
  return params;
}

export function getImplementedUnits(): UnitId[] {
  return [1, 2, 3, 4, 5, 6, 7];
}
