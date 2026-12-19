import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import {
  applyMinimumDistanceClassification,
  applyPerceptronClassifier,
} from '../../core/unit7/representation.ts';
import type { MethodDefinition } from '../types.ts';

export const minDistanceClassifierMethod: MethodDefinition = {
  id: 'u7-min-distance',
  name: 'Minimum distance classifier (3-class)',
  unit: 7,
  family: 'representation-description',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'protoDark',
      label: 'Class 1 prototype (dark)',
      default: 40,
      min: 0,
      max: 120,
      step: 5,
      description: 'Mean intensity prototype for dark regions.',
    },
    {
      kind: 'number',
      key: 'protoMid',
      label: 'Class 2 prototype (mid)',
      default: 128,
      min: 60,
      max: 200,
      step: 5,
      description: 'Mean intensity prototype for mid-tone regions.',
    },
    {
      kind: 'number',
      key: 'protoBright',
      label: 'Class 3 prototype (bright)',
      default: 220,
      min: 140,
      max: 255,
      step: 5,
      description: 'Mean intensity prototype for bright regions.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const protos = [
      Number(params.protoDark ?? 40),
      Number(params.protoMid ?? 128),
      Number(params.protoBright ?? 220),
    ];
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      applyMinimumDistanceClassification(plane, protos),
    );
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Prototypes: protos.join(', '),
      },
    };
  },
  formula: {
    latex: 'd_j(\\mathbf{x}) = \\|\\mathbf{x} - \\mathbf{m}_j\\|, \\quad \\text{assign } \\arg\\min_j d_j(\\mathbf{x})',
    symbols: [
      { symbol: '\\mathbf{m}_j', meaning: 'Prototype mean vector for class ω_j' },
    ],
  },
  effects: {
    summary: 'Assigns each pixel to the nearest class prototype intensity using Euclidean distance.',
    noise: 'Pixels near decision midpoints can flicker under additive noise.',
    detail: 'Quantizes image cleanly into 3 semantic intensity classes.',
    edges: 'Creates crisp class boundaries at prototype midpoints.',
  },
  whenToUse: 'Simple statistical classification when classes form compact clusters around distinct means.',
  sideEffects: 'Ignores class covariance and spatial context.',
  pythonEquivalent: `labels = np.argmin([np.abs(img - m) for m in prototypes], axis=0)`,
  theoryId: 'unit7-representation',
};

export const perceptronMethod: MethodDefinition = {
  id: 'u7-perceptron',
  name: 'Linear perceptron decision demo',
  unit: 7,
  family: 'representation-description',
  inputType: 'grayscale',
  parameters: [
    {
      kind: 'number',
      key: 'wIntensity',
      label: 'Weight w₁ (intensity)',
      default: 2.0,
      min: -4,
      max: 4,
      step: 0.2,
      description: 'Positive favors bright pixels; negative favors dark pixels.',
    },
    {
      kind: 'number',
      key: 'wX',
      label: 'Weight w₂ (horizontal x)',
      default: 0.6,
      min: -4,
      max: 4,
      step: 0.2,
      description: 'Tilts the linear decision hyperplane left/right across the image.',
    },
    {
      kind: 'number',
      key: 'bias',
      label: 'Bias w₀',
      default: 0,
      min: -2,
      max: 2,
      step: 0.1,
      description: 'Shifts the decision boundary threshold.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const wI = Number(params.wIntensity ?? 2.0);
    const wX = Number(params.wX ?? 0.6);
    const b = Number(params.bias ?? 0);
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) =>
      applyPerceptronClassifier(plane, width, height, wI, wX, b),
    );
    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        Hyperplane: `${wI.toFixed(1)}·I + ${wX.toFixed(1)}·x + ${b.toFixed(1)} ≥ 0`,
      },
    };
  },
  formula: {
    latex: 'y = \\text{step}\\bigl(w_1 I + w_2 x + w_0\\bigr)',
    symbols: [
      { symbol: 'w_1, w_2', meaning: 'Feature weights on normalized intensity and horizontal coordinate' },
      { symbol: 'w_0', meaning: 'Bias shifting the separating hyperplane' },
    ],
  },
  effects: {
    summary: 'Visualizes a single-layer perceptron linear boundary separating normalized (intensity, x) feature space.',
    noise: 'Pixels close to the hyperplane flip class under small perturbations.',
    detail: 'Outputs a crisp binary class map.',
    edges: 'Decision boundary varies linearly across uneven horizontal lighting.',
  },
  whenToUse: 'Building intuition for linear classifiers and how feature weights tilt a separating hyperplane.',
  sideEffects: 'Cannot separate non-linearly separable classes without hidden layers.',
  pythonEquivalent: `out = ((w_i * I_norm + w_x * x_norm + b) >= 0).astype(np.uint8) * 255`,
  theoryId: 'unit7-representation',
};
