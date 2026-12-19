import { scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { transformAndReconstruct } from '../../core/unit3/transforms.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const haarTransformMethod: MethodDefinition = {
  id: 'haar-transform',
  name: '2-D Haar transform & reconstruction',
  unit: 3,
  family: 'frequency-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'keepPercent',
      label: 'Retained coefficients (%)',
      default: 10,
      min: 0.5,
      max: 100,
      step: 0.5,
      description: 'Percentage of largest-magnitude Haar wavelet coefficients retained before inverse transform.',
    },
    {
      kind: 'select',
      key: 'view',
      label: 'Display output',
      default: 'reconstruct',
      options: [
        { value: 'reconstruct', label: 'Reconstructed image from kept %' },
        { value: 'spectrum', label: 'Multi-scale Haar coefficient map' },
      ],
      description: 'Inspect hierarchical LL/LH/HL/HH subbands or spatial reconstruction.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const keepPercent = Number(params.keepPercent ?? 10);
    const view = params.view === 'spectrum' ? 'spectrum' : 'reconstruct';
    let meta: Record<string, string | number> = {};
    let spectrumRaw: Float64Array = new Float64Array(0);

    const res = runSingleChannelOp(
      input,
      width,
      height,
      channels,
      context.colorMode,
      view === 'reconstruct',
      (plane) => {
        const result = transformAndReconstruct(plane, width, height, 'haar', keepPercent);
        meta = {
          'Padded grid': `${result.paddedW} × ${result.paddedH}`,
          'Kept coefficients': `${result.keptCount.toLocaleString()} / ${result.totalCount.toLocaleString()} (${keepPercent}%)`,
          'Retained energy': `${result.retainedEnergyPct.toFixed(2)}%`,
        };
        spectrumRaw = result.spectrumPreview;
        return view === 'spectrum' ? result.spectrumPreview : result.raw;
      },
    );

    if (view === 'spectrum') {
      return {
        output: scaleRawToUint8(spectrumRaw, 'clip'),
        width,
        height,
        channels: 1,
        raw: spectrumRaw,
        displayScaling: 'min-max',
        metadata: meta,
      };
    }

    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: meta,
    };
  },
  formula: {
    latex: 'a = \\frac{x_0 + x_1}{\\sqrt{2}}, \\quad d = \\frac{x_0 - x_1}{\\sqrt{2}}',
    symbols: [
      { symbol: 'a', meaning: 'Normalized local average (approximation coefficient)' },
      { symbol: 'd', meaning: 'Normalized local difference (detail coefficient)' },
    ],
  },
  effects: {
    summary: 'Separates image structure into localized dyadic averages and differences across both space and scale.',
    noise: 'Thresholds small detail coefficients across fine scales to denoise while preserving strong local edges.',
    detail: 'Retains sharp localized edges cleanly at moderate keep %, drops tiny gradients to flat blocks at very low %.',
    edges: 'Preserves edge localization sharply without sinusoidal ringing; extreme compression yields square blocking.',
  },
  whenToUse: 'Multi-resolution analysis, fast addition/subtraction coding, and images with sharp piecewise-constant edges.',
  sideEffects: 'Aggressive truncation (< 5%) produces dyadic square staircase artifacts on smooth tonal ramps.',
  pythonEquivalent: `# Recursive orthonormal pair sum/diff divided by sqrt(2) across rows then columns`,
  theoryId: 'unit3-other-transforms',
};
