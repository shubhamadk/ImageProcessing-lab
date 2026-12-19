import { applyFrequencyFilter, scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const freqLaplacianMethod: MethodDefinition = {
  id: 'freq-laplacian',
  name: 'Frequency-domain Laplacian',
  unit: 3,
  family: 'frequency-filtering',
  inputType: 'grayscale',
  supportsColorLuminance: true,
  parameters: [
    {
      kind: 'select',
      key: 'mode',
      label: 'Output mode',
      default: 'sharpen',
      options: [
        { value: 'sharpen', label: 'Sharpened image (f - c·∇²f)' },
        { value: 'response-abs', label: 'Absolute Laplacian |∇²f| scaled 0–255' },
        { value: 'response-shift', label: 'Signed Laplacian shifted to 128' },
      ],
      description: 'View the pure second-derivative response or subtract it from the image to sharpen.',
    },
    {
      kind: 'number',
      key: 'sharpenAmount',
      label: 'Sharpening weight c',
      default: 0.4,
      min: 0.1,
      max: 1.5,
      step: 0.1,
      description: 'Weight applied to normalized ∇²f when Output mode is Sharpened image.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const mode =
      params.mode === 'response-abs' || params.mode === 'response-shift' ? params.mode : 'sharpen';
    const sharpenAmount = mode === 'sharpen' ? Number(params.sharpenAmount ?? 0.4) : 0;
    let rawOut: Float64Array = new Float64Array(0);
    let info = { paddedW: 0, paddedH: 0 };

    const res = runSingleChannelOp(
      input,
      width,
      height,
      channels,
      context.colorMode,
      mode === 'sharpen',
      (plane) => {
        const f = applyFrequencyFilter(plane, width, height, {
          kind: 'laplacian',
          avoidWraparound: true,
          laplacianSharpenAmount: sharpenAmount,
        });
        rawOut = f.raw;
        info = { paddedW: f.paddedW, paddedH: f.paddedH };
        return rawOut;
      },
    );

    const scaling = mode === 'sharpen' ? 'clip' : mode === 'response-abs' ? 'abs-scale' : 'shift-scale';
    return {
      output: scaling === 'clip' ? res.output : scaleRawToUint8(rawOut, scaling),
      width,
      height,
      channels: scaling === 'clip' ? res.outChannels : 1,
      raw: rawOut,
      displayScaling: scaling,
      metadata: {
        'DFT grid': `${info.paddedW} × ${info.paddedH}`,
        Mode: mode === 'sharpen' ? `Sharpen (c=${sharpenAmount})` : mode,
      },
    };
  },
  formula: {
    latex: 'H(u, v) = -4\\pi^2 D(u, v)^2, \\quad g(x, y) = f(x, y) - c\\,\\nabla^2 f(x, y)',
    symbols: [
      { symbol: 'D(u,v)', meaning: 'Distance from centered frequency origin' },
      { symbol: 'c', meaning: 'Normalized sharpening weight' },
    ],
  },
  effects: {
    summary: 'Implements isotropic second-derivative sharpening via quadratic H(u,v) ∝ -D² multiplication in Fourier space.',
    noise: 'Heavily amplifies highest-frequency sensor noise because gain grows quadratically with frequency.',
    detail: 'Boosts crisp fine textures uniformly across all orientations.',
    edges: 'Produces bright/dark overshoot along edges when c is large.',
  },
  whenToUse: 'Isotropic frequency-domain sharpening cleanly equivalent to spatial Laplacian enhancement.',
  sideEffects: 'Very sensitive to high-frequency noise; smooth noise beforehand if grainy.',
  pythonEquivalent: `H = -(D ** 2)
lap = np.real(np.fft.ifft2(np.fft.ifftshift(F_shift * H)))
lap_norm = lap / (np.max(np.abs(lap)) + 1e-12) * 255.0
out = np.clip(img - c * lap_norm, 0, 255)`,
  theoryId: 'unit3-frequency-filters',
};
