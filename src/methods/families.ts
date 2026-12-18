/** Display names for method families, in the order they appear. A family is shown only when it has methods. */
export const familyLabels: Record<string, string> = {
  'point-operations': 'Point operations',
  histogram: 'Histogram processing',
  smoothing: 'Smoothing filters',
  sharpening: 'Sharpening',
  edges: 'Gradient and edge detectors',
  magnification: 'Magnification',
  spectrum: 'Fourier spectrum',
  'frequency-filters': 'Frequency-domain filters',
  transforms: 'Transform coding',
  noise: 'Noise and degradation',
  restoration: 'Restoration filters',
  quantization: 'Quantization',
  morphology: 'Erosion, dilation, opening, closing',
  'shape-operations': 'Shape operations',
  detection: 'Point and line detection',
  thresholding: 'Thresholding',
  regions: 'Region-based segmentation',
  hough: 'Hough transform',
};

export const familyOrder = Object.keys(familyLabels);
