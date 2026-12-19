import { runSingleChannelOp } from '../../core/unit2/intensity.ts';
import { computeRegionalDescriptors, computeTextureMeasures } from '../../core/unit7/representation.ts';
import { BINARY_THRESHOLD_PARAMS, resolveBinaryInput } from '../unit5/helpers.ts';
import type { MethodDefinition } from '../types.ts';

export const regionalTextureMethod: MethodDefinition = {
  id: 'u7-regional-texture',
  name: 'Regional & texture descriptors',
  unit: 7,
  family: 'representation-description',
  inputType: 'grayscale',
  parameters: [...BINARY_THRESHOLD_PARAMS],
  process: (input, width, height, channels, params, context) => {
    let meta: Record<string, string | number> = {};
    const res = runSingleChannelOp(input, width, height, channels, context.colorMode, false, (plane) => {
      const { binary, modeLabel } = resolveBinaryInput(plane, params);
      const reg = computeRegionalDescriptors(binary, width, height);
      const tex = computeTextureMeasures(plane);

      const out = new Float64Array(width * height);
      for (let i = 0; i < out.length; i++) out[i] = binary[i] === 1 ? 190 : 20;
      const cx = Math.max(0, Math.min(width - 1, Math.round(reg.centroidX)));
      const cy = Math.max(0, Math.min(height - 1, Math.round(reg.centroidY)));
      for (let d = -5; d <= 5; d++) {
        if (cx + d >= 0 && cx + d < width) out[cy * width + cx + d] = 255;
        if (cy + d >= 0 && cy + d < height) out[(cy + d) * width + cx] = 255;
      }

      meta = {
        Binarization: modeLabel,
        'Area / Perimeter': `${reg.area} px / ${reg.perimeter} px`,
        'Compactness P²/A': reg.compactness.toFixed(2),
        'Centroid (x, y)': `(${reg.centroidX.toFixed(1)}, ${reg.centroidY.toFixed(1)})`,
        'Texture mean / std': `${tex.mean.toFixed(1)} / ${tex.stdDev.toFixed(1)}`,
        'Smoothness R / Entropy': `${tex.smoothnessR.toFixed(3)} / ${tex.entropy.toFixed(2)} bpp`,
      };
      return out;
    });

    return {
      output: res.output,
      width,
      height,
      channels: 1,
      raw: res.raw,
      displayScaling: 'clip',
      metadata: meta,
    };
  },
  formula: {
    latex: 'C = \\frac{P^2}{A}, \\quad R = 1 - \\frac{1}{1 + \\sigma^2}, \\quad U = \\sum p(z_i)^2',
    symbols: [
      { symbol: 'C', meaning: 'Compactness (minimum 4π for a continuous circle)' },
      { symbol: 'R', meaning: 'Normalized histogram smoothness in [0, 1]' },
      { symbol: 'U', meaning: 'Uniformity (energy) maximized when intensities are constant' },
    ],
  },
  effects: {
    summary: 'Extracts foreground area, perimeter, compactness, centroid crosshair, and global statistical texture measures.',
    noise: 'Raises texture entropy and standard deviation while lowering uniformity U.',
    detail: 'Displays the binary foreground region with its centroid crosshair.',
    edges: 'Perimeter counts 4-neighbour boundary pixels.',
  },
  whenToUse: 'Extracting numeric feature vectors for region comparison and classification.',
  sideEffects: 'Global texture mixes foreground and background unless masked.',
  pythonEquivalent: `p = np.bincount(img.ravel(), minlength=256) / img.size
uniformity = np.sum(p ** 2)`,
  theoryId: 'unit7-representation',
};
