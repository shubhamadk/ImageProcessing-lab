import type { MethodDefinition } from '../types.ts';
import { bitPlaneSlicingMethod } from './bitPlaneSlicing.ts';
import { contrastStretchingMethod } from './contrastStretching.ts';
import { gammaMethod } from './gamma.ts';
import { gaussianFilterMethod } from './gaussianFilter.ts';
import { gradientFilterMethod } from './gradientFilter.ts';
import { highBoostMethod } from './highBoost.ts';
import { highPassMethod } from './highPass.ts';
import { histogramEqualizationMethod } from './histogramEqualization.ts';
import { histogramSpecificationMethod } from './histogramSpecification.ts';
import { intensitySlicingMethod } from './intensitySlicing.ts';
import { inverseLogMethod } from './inverseLog.ts';
import { laplacianMethod } from './laplacian.ts';
import { logMethod } from './log.ts';
import { magnifyInterpolationMethod } from './magnifyInterpolation.ts';
import { magnifyReplicationMethod } from './magnifyReplication.ts';
import { maxFilterMethod } from './maxFilter.ts';
import { meanFilterMethod } from './meanFilter.ts';
import { medianFilterMethod } from './medianFilter.ts';
import { minFilterMethod } from './minFilter.ts';
import { negativeMethod } from './negative.ts';
import { thresholdingMethod } from './thresholding.ts';
import { unsharpMaskingMethod } from './unsharpMasking.ts';
import { weightedMeanFilterMethod } from './weightedMeanFilter.ts';

export const UNIT2_METHODS: readonly MethodDefinition[] = [
  negativeMethod,
  logMethod,
  inverseLogMethod,
  gammaMethod,
  contrastStretchingMethod,
  thresholdingMethod,
  intensitySlicingMethod,
  bitPlaneSlicingMethod,
  histogramEqualizationMethod,
  histogramSpecificationMethod,
  meanFilterMethod,
  weightedMeanFilterMethod,
  gaussianFilterMethod,
  medianFilterMethod,
  minFilterMethod,
  maxFilterMethod,
  laplacianMethod,
  gradientFilterMethod,
  highPassMethod,
  unsharpMaskingMethod,
  highBoostMethod,
  magnifyReplicationMethod,
  magnifyInterpolationMethod,
];
