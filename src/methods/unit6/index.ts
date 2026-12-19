import type { MethodDefinition } from '../types.ts';
import { adaptiveThresholdMethod } from './adaptiveThreshold.ts';
import { cannyEdgeMethod } from './cannyEdge.ts';
import { globalThresholdMethod } from './globalThreshold.ts';
import { houghTransformMethod } from './houghTransform.ts';
import { lineDetectionMethod } from './lineDetection.ts';
import { logEdgeMethod } from './logEdge.ts';
import { otsuThresholdMethod } from './otsuThreshold.ts';
import { pointDetectionMethod } from './pointDetection.ts';
import { regionGrowingMethod } from './regionGrowing.ts';
import { splitAndMergeMethod } from './splitAndMerge.ts';

export const UNIT6_METHODS: readonly MethodDefinition[] = [
  pointDetectionMethod,
  lineDetectionMethod,
  logEdgeMethod,
  cannyEdgeMethod,
  houghTransformMethod,
  globalThresholdMethod,
  otsuThresholdMethod,
  adaptiveThresholdMethod,
  regionGrowingMethod,
  splitAndMergeMethod,
];
