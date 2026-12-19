import { analyzeSpectrum } from '../../core/unit3/fft.ts';
import { scaleRawToUint8 } from '../../core/unit3/filters.ts';
import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import type { MethodDefinition } from '../types.ts';

export const fftSpectrumMethod: MethodDefinition = {
  id: 'fft-spectrum',
  name: '2-D FFT magnitude & phase',
  unit: 3,
  family: 'frequency-transforms',
  inputType: 'grayscale',
  supportsColorLuminance: false,
  parameters: [
    {
      kind: 'select',
      key: 'view',
      label: 'Display component',
      default: 'log-magnitude',
      options: [
        { value: 'log-magnitude', label: 'Centered log magnitude log(1 + |F|)' },
        { value: 'phase', label: 'Phase angle ∠F(u, v) in [-π, π]' },
        { value: 'phase-only', label: 'Phase-only IFFT reconstruction (|F| = 1)' },
        { value: 'magnitude-only', label: 'Magnitude-only IFFT reconstruction (∠F = 0)' },
      ],
      description: 'Inspect the spectrum or test whether structure lives in phase or magnitude.',
    },
  ],
  process: (input, width, height, channels, params, context) => {
    const view =
      params.view === 'phase' || params.view === 'phase-only' || params.view === 'magnitude-only'
        ? params.view
        : 'log-magnitude';
    let meta: Record<string, string | number> = {};
    let rawOut: Float64Array = new Float64Array(0);

    runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const analysis = analyzeSpectrum(plane, width, height, true);
      meta = {
        'FFT grid (power of 2)': `${analysis.paddedW} × ${analysis.paddedH}`,
        'DC magnitude |F(0,0)|': Math.round(analysis.dcMagnitude),
        'Max log(1 + |F|)': analysis.maxLogMagnitude.toFixed(2),
      };
      if (view === 'phase') rawOut = analysis.phaseScaled;
      else if (view === 'phase-only') rawOut = analysis.phaseOnlySpatial;
      else if (view === 'magnitude-only') rawOut = analysis.magnitudeOnlySpatial;
      else rawOut = analysis.logMagnitudeScaled;
      return rawOut;
    });

    return {
      output: scaleRawToUint8(rawOut, 'clip'),
      width,
      height,
      channels: 1,
      raw: rawOut,
      displayScaling: 'min-max',
      metadata: meta,
    };
  },
  formula: {
    latex: 'F(u, v) = \\sum_{x=0}^{M-1} \\sum_{y=0}^{N-1} (-1)^{x+y} f(x, y)\\, e^{-j2\\pi (ux/M + vy/N)}',
    symbols: [
      { symbol: '(-1)^{x+y}', meaning: 'Pre-multiplication shifting DC (0,0) to the center of the spectrum' },
      { symbol: '|F(u,v)|', meaning: 'Fourier magnitude spectrum (displayed as c·log(1 + |F|))' },
      { symbol: '\\phi(u,v)', meaning: 'Phase angle carrying edge location and spatial structure' },
    ],
  },
  effects: {
    summary: 'Computes centered power-of-2 2-D FFT and lets you inspect log magnitude, phase, or phase-only reconstruction.',
    noise: 'White random noise spreads energy evenly across high-frequency corners; periodic stripes create sharp symmetric spikes.',
    detail: 'Phase-only IFFT retains recognizable edges and geometry; magnitude-only loses structural alignment.',
    edges: 'Oriented spatial edges appear as perpendicular bright rays passing through the centered DC peak.',
  },
  whenToUse: 'Diagnosing periodic interference frequencies or checking high- vs low-frequency energy distribution before filtering.',
  sideEffects: 'Zero-padding to the next power of 2 introduces faint horizontal/vertical crosshair lines along the central axes.',
  pythonEquivalent: `F = np.fft.fftshift(np.fft.fft2(img))
mag = np.log1p(np.abs(F))
phase_only = np.real(np.fft.ifft2(np.fft.ifftshift(np.exp(1j * np.angle(F)))))`,
  theoryId: 'unit3-dft-fft',
};
