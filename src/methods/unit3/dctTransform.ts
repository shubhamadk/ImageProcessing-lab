import { scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { transformAndReconstruct } from '../../core/unit3/transforms.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const dctTransformMethod: MethodDefinition = {
  id: 'dct-transform',
  name: '2-D DCT & coefficient compression',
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
      description: 'Percentage of largest-magnitude DCT coefficients kept before inverse reconstruction.',
    },
    {
      kind: 'select',
      key: 'view',
      label: 'Display output',
      default: 'reconstruct',
      options: [
        { value: 'reconstruct', label: 'Reconstructed image from kept %' },
        { value: 'spectrum', label: 'Log-magnitude DCT coefficient map' },
      ],
      description: 'Compare the reconstructed image or inspect top-left energy compaction in coefficient space.',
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
        const result = transformAndReconstruct(plane, width, height, 'dct', keepPercent);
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
    latex: 'C(u, v) = \\alpha(u)\\alpha(v) \\sum_{x=0}^{M-1}\\sum_{y=0}^{N-1} f(x, y) \\cos\\!\\left[\\frac{\\pi(2x+1)u}{2M}\\right] \\cos\\!\\left[\\frac{\\pi(2y+1)v}{2N}\\right]',
    symbols: [
      { symbol: '\\alpha(0) = \\sqrt{1/N}', meaning: 'Orthonormal DC normalization factor' },
      { symbol: '\\alpha(k>0) = \\sqrt{2/N}', meaning: 'Orthonormal AC cosine basis normalization' },
    ],
  },
  effects: {
    summary: 'Compacts nearly all natural image energy into a small fraction of low-frequency top-left DCT coefficients.',
    noise: 'Dropping small high-frequency coefficients naturally denoises mild broadband grain.',
    detail: 'At 5–15% kept coefficients, major structure stays sharp while tiny micro-textures smooth away.',
    edges: 'Even boundary reflection reduces discontinuity ringing compared with periodic DFT truncation.',
  },
  whenToUse: 'Lossy transform coding (JPEG basis) and global energy compaction with real-valued arithmetic.',
  sideEffects: 'Keeping < 2% coefficients creates subtle cosine ripple ringing around high-contrast edges.',
  pythonEquivalent: `from scipy.fft import dctn, idctn
C = dctn(img, norm='ortho')
thresh = np.percentile(np.abs(C), 100 - keep_pct)
recon = np.clip(idctn(C * (np.abs(C) >= thresh), norm='ortho'), 0, 255)`,
  theoryId: 'unit3-other-transforms',
};
