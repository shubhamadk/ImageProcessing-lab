import type { MethodDefinition } from '../types.ts';
import { boundaryExtractionMethod } from './boundaryExtraction.ts';
import { closingMethod } from './closing.ts';
import { connectedComponentsMethod } from './connectedComponents.ts';
import { convexHullMethod } from './convexHull.ts';
import { dilationMethod } from './dilation.ts';
import { erosionMethod } from './erosion.ts';
import { hitOrMissMethod } from './hitOrMiss.ts';
import { morphologicalGradientMethod } from './morphologicalGradient.ts';
import { whiteTophatMethod } from './whiteTophat.ts';
import { blackTophatMethod } from './blackTophat.ts';
import { openingMethod } from './opening.ts';
import { pruningMethod } from './pruning.ts';
import { regionFillingMethod } from './regionFilling.ts';
import { skeletonMethod } from './skeleton.ts';
import { thickeningMethod } from './thickening.ts';
import { thinningMethod } from './thinning.ts';

export const UNIT5_METHODS: readonly MethodDefinition[] = [
  erosionMethod,
  dilationMethod,
  openingMethod,
  closingMethod,
  hitOrMissMethod,
  morphologicalGradientMethod,
  whiteTophatMethod,
  blackTophatMethod,
  boundaryExtractionMethod,
  regionFillingMethod,
  connectedComponentsMethod,
  convexHullMethod,
  thinningMethod,
  thickeningMethod,
  skeletonMethod,
  pruningMethod,
];
