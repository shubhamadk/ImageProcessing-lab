import type { MethodDefinition } from '../types.ts';
import { butterworthHighpassMethod } from './butterworthHighpass.ts';
import { butterworthLowpassMethod } from './butterworthLowpass.ts';
import { dctTransformMethod } from './dctTransform.ts';
import { fftSpectrumMethod } from './fftSpectrum.ts';
import { freqLaplacianMethod } from './freqLaplacian.ts';
import { gaussianHighpassMethod } from './gaussianHighpass.ts';
import { gaussianLowpassMethod } from './gaussianLowpass.ts';
import { haarTransformMethod } from './haarTransform.ts';
import { hadamardTransformMethod } from './hadamardTransform.ts';
import { idealHighpassMethod } from './idealHighpass.ts';
import { idealLowpassMethod } from './idealLowpass.ts';

export const UNIT3_METHODS: readonly MethodDefinition[] = [
  fftSpectrumMethod,
  idealLowpassMethod,
  butterworthLowpassMethod,
  gaussianLowpassMethod,
  idealHighpassMethod,
  butterworthHighpassMethod,
  gaussianHighpassMethod,
  freqLaplacianMethod,
  dctTransformMethod,
  haarTransformMethod,
  hadamardTransformMethod,
];
