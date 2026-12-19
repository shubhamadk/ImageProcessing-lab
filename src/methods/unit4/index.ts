import type { MethodDefinition } from '../types.ts';
import { alphaTrimmedMeanMethod } from './alphaTrimmedMean.ts';
import { bandPassFilterMethod } from './bandPassFilter.ts';
import { bandRejectFilterMethod } from './bandRejectFilter.ts';
import { contraharmonicMeanMethod } from './contraharmonicMean.ts';
import { degradationModelMethod } from './degradationModel.ts';
import { geometricMeanMethod } from './geometricMean.ts';
import { harmonicMeanMethod } from './harmonicMean.ts';
import { huffmanCodingMethod } from './huffmanCoding.ts';
import { igsCodingMethod } from './igsCoding.ts';
import { inverseFilterMethod } from './inverseFilter.ts';
import { midpointFilterMethod } from './midpointFilter.ts';
import { noiseEstimationMethod } from './noiseEstimation.ts';
import { runLengthCodingMethod } from './runLengthCoding.ts';
import { wienerFilterMethod } from './wienerFilter.ts';

export const UNIT4_METHODS: readonly MethodDefinition[] = [
  degradationModelMethod,
  noiseEstimationMethod,
  geometricMeanMethod,
  harmonicMeanMethod,
  contraharmonicMeanMethod,
  midpointFilterMethod,
  alphaTrimmedMeanMethod,
  bandRejectFilterMethod,
  bandPassFilterMethod,
  inverseFilterMethod,
  wienerFilterMethod,
  huffmanCodingMethod,
  runLengthCodingMethod,
  igsCodingMethod,
];
