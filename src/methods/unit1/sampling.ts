import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { applySpatialSampling } from '../../core/unit1/fundamentals.ts';
import type { MethodDefinition } from '../types.ts';

export const spatialSamplingMethod: MethodDefinition = {
  id: 'u1-sampling',
  name: 'Spatial sampling (resolution)',
  unit: 1,
  family: 'fundamentals',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'number',
      key: 'factor',
      label: 'Subsampling factor',
      default: 4,
      min: 1,
      max: 16,
      step: 1,
      description: 'Groups each factor × factor block into a single spatial sample (lower resolution).',
    },
    {
      kind: 'select',
      key: 'mode',
      label: 'Sampling rule',
      default: 'average',
      options: [
        { value: 'average', label: 'Block average (anti-aliased)' },
        { value: 'subsample', label: 'Top-left pixel decimation (aliasing)' },
      ],
      description: 'Compare smooth block averaging with raw decimation that induces jagged aliasing.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const factor = Number(params.factor ?? 4);
    const mode = params.mode === 'subsample' ? 'subsample' : 'average';
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, true, (plane) =>
      applySpatialSampling(plane, width, height, factor, mode),
    );
    return {
      output: res.output,
      width,
      height,
      channels: res.outChannels,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: {
        'Effective samples': `${Math.ceil(width / factor)} × ${Math.ceil(height / factor)}`,
        'Sampling factor': `${factor}×`,
      },
    };
  },
  formula: {
    latex: 'f_s(x, y) = f\\!\\left(\\lfloor x/k \\rfloor k,\\; \\lfloor y/k \\rfloor k\\right)',
    symbols: [
      { symbol: 'k', meaning: 'Subsampling factor controlling spatial resolution' },
    ],
  },
  effects: {
    summary: 'Reduces spatial sampling density to demonstrate checkerboard aliasing and pixelation.',
    noise: 'Block averaging suppresses random grain; raw decimation passes aliased noise.',
    detail: 'Drops fine spatial details smaller than factor k.',
    edges: 'Turns curved and diagonal edges into stair-stepped squares.',
  },
  whenToUse: 'Studying spatial resolution, sampling rate, and aliasing trade-offs.',
  sideEffects: 'Irreversibly discards high-frequency spatial information.',
  pythonEquivalent: `small = img[::k, ::k]
out = np.repeat(np.repeat(small, k, axis=0), k, axis=1)`,
  theoryId: 'unit1-fundamentals',
};
