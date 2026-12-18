/** Display names for method families, in the order they appear. A family is shown only when it has methods. */
export const familyLabels: Record<string, string> = {
  'point-operations': 'Point operations',
  histogram: 'Histogram processing',
  smoothing: 'Smoothing filters',
  sharpening: 'Sharpening',
  edges: 'Gradient filters',
  magnification: 'Magnification',
  spectrum: 'Fourier spectrum',
  'frequency-filters': 'Frequency-domain filters',
  transforms: 'Transform coding',
  noise: 'Noise and degradation',
  restoration: 'Restoration filters',
  quantization: 'Quantization',
};

export const familyOrder = Object.keys(familyLabels);
