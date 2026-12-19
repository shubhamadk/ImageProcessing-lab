import type { MethodDefinition } from '../types.ts';
import { distanceTransformMethod } from './distanceTransform.ts';
import { quantizationMethod } from './quantization.ts';
import { spatialSamplingMethod } from './sampling.ts';

export const UNIT1_METHODS: readonly MethodDefinition[] = [
  spatialSamplingMethod,
  quantizationMethod,
  distanceTransformMethod,
];
