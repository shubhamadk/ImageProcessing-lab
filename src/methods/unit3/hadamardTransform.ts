import { scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { transformAndReconstruct } from '../../core/unit3/transforms.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const hadamardTransformMethod: MethodDefinition = {
  id: 'hadamard-transform',
  name: '2-D Walsh–Hadamard transform',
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
      description: 'Percentage of largest-magnitude Hadamard coefficients retained before inverse transform.',
    },
    {
      kind: 'select',
      key: 'view',
      label: 'Display output',
      default: 'reconstruct',
      options: [
        { value: 'reconstruct', label: 'Reconstructed image from kept %' },
        { value: 'spectrum', label: 'Log-magnitude Hadamard sequency map' },
      ],
      description: 'Compare spatial reconstruction or inspect the symmetric orthonormal sequency map.',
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
        const result = transformAndReconstruct(plane, width, height, 'hadamard', keepPercent);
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
    latex: 'H_{2^k} = \\frac{1}{\\sqrt{2}} \\begin{bmatrix} H_{2^{k-1}} & H_{2^{k-1}} \\\\ H_{2^{k-1}} & -H_{2^{k-1}} \\end{bmatrix}, \\quad T = H_N f H_N',
    symbols: [
      { symbol: 'H_N', meaning: 'Symmetric orthonormal +/-1 Hadamard matrix of power-of-2 order N' },
      { symbol: 'T', meaning: '2-D Hadamard transform (its own inverse up to scaling)' },
    ],
  },
  effects: {
    summary: 'Uses only ±1 rectangular square-wave basis functions; fast to compute without trigonometric multiplications.',
    noise: 'Thresholds small sequency components similarly to DCT at medium percentages.',
    detail: 'Compacts slightly less energy into top coefficients than DCT on smooth photographs, more on binary patterns.',
    edges: 'Heavy pruning produces blocky rectangular superposition grids along Walsh square-wave transitions.',
  },
  whenToUse: 'Hardware-friendly multiplier-free transforms or fast symmetric feature extraction on power-of-2 grids.',
  sideEffects: 'Lower energy compaction than DCT on natural continuous-tone scenes.',
  pythonEquivalent: `# Fast Walsh-Hadamard butterfly: a, b -> a + b, a - b, scaled by 1/sqrt(N)`,
  theoryId: 'unit3-other-transforms',
};
