export interface UnitInfo {
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  summary: string;
  /** True once the unit has working methods in the lab. */
  available: boolean;
  /** Shown instead of "Not available yet" when only part of the unit is built. */
  partial?: string;
}

export const units: UnitInfo[] = [
  { n: 1, title: 'Fundamentals', summary: 'Sampling, quantization, neighbours, connectivity and distances.', available: false },
  { n: 2, title: 'Spatial enhancement', summary: 'Point operations, histograms, spatial filters and magnification.', available: true },
  { n: 3, title: 'Frequency domain', summary: 'The Fourier transform, frequency filters and other transforms.', available: true },
  { n: 4, title: 'Restoration and compression', summary: 'Noise models, restoration filters and lossless coding.', available: true },
  { n: 5, title: 'Morphology', summary: 'Erosion, dilation and the operations built from them.', available: false },
  { n: 6, title: 'Segmentation', summary: 'Edges, thresholds, the Hough transform and region methods.', available: false },
  { n: 7, title: 'Representation and description', summary: 'Chain codes, descriptors, texture and simple classifiers.', available: false },
];
