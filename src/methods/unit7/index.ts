import type { MethodDefinition } from '../types.ts';
import { minDistanceClassifierMethod, perceptronMethod } from './classifiers.ts';
import { fourierDescriptorsMethod } from './fourierDescriptors.ts';
import { regionalTextureMethod } from './regionalTexture.ts';

export const UNIT7_METHODS: readonly MethodDefinition[] = [
  fourierDescriptorsMethod,
  regionalTextureMethod,
  minDistanceClassifierMethod,
  perceptronMethod,
];
