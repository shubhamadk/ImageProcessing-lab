import type { FamilyMeta, UnitId, UnitMeta } from './types.ts';

export const UNITS: readonly UnitMeta[] = [
  {
    id: 1,
    title: 'Unit 1: Digital Image Fundamentals',
    shortTitle: 'Fundamentals',
    description: 'Sampling, quantization, false contouring, pixel neighbourhoods, connectivity, and distance metrics.',
    families: ['fundamentals'],
  },
  {
    id: 2,
    title: 'Unit 2: Spatial Domain Enhancement',
    shortTitle: 'Spatial enhancement',
    description: 'Gray-level transforms, bit-plane slicing, histogram processing, smoothing, sharpening, and magnification.',
    families: [
      'intensity-transforms',
      'histogram-processing',
      'spatial-smoothing',
      'spatial-sharpening',
      'geometric',
    ],
  },
  {
    id: 3,
    title: 'Unit 3: Frequency Domain Filtering',
    shortTitle: 'Frequency domain',
    description: '2-D DFT/FFT spectra, ideal/Butterworth/Gaussian low-pass and high-pass filters, DCT, Haar, and Hadamard.',
    families: ['frequency-transforms', 'frequency-filtering'],
  },
  {
    id: 4,
    title: 'Unit 4: Restoration and Compression',
    shortTitle: 'Restoration & compression',
    description: 'Noise models, mean & order-statistic restoration filters, Wiener/inverse filtering, Huffman, RLE, and IGS.',
    families: ['noise-restoration', 'compression'],
  },
  {
    id: 5,
    title: 'Unit 5: Morphological Image Processing',
    shortTitle: 'Morphology',
    description: 'Structuring elements, erosion, dilation, opening, closing, hit-or-miss, boundaries, region filling, and skeletons.',
    families: ['morphology'],
  },
  {
    id: 6,
    title: 'Unit 6: Image Segmentation',
    shortTitle: 'Segmentation',
    description: 'Point/line/edge detection (Roberts, Prewitt, Sobel, LoG, Canny), Hough transform, Otsu/adaptive thresholding, and region growing.',
    families: ['edge-detection', 'thresholding-region'],
  },
  {
    id: 7,
    title: 'Unit 7: Representation and Description',
    shortTitle: 'Representation & description',
    description: 'Chain codes, shape numbers, signatures, Fourier descriptors, texture measures, and simple classifiers.',
    families: ['representation-description'],
  },
];

export const FAMILIES: readonly FamilyMeta[] = [
  { id: 'fundamentals', unit: 1, label: 'Sampling, quantization & geometry', description: 'Resolution, quantization levels, and pixel distances.' },
  { id: 'intensity-transforms', unit: 2, label: 'Intensity transforms', description: 'Pointwise gray-level and bit-plane mappings.' },
  { id: 'histogram-processing', unit: 2, label: 'Histogram processing', description: 'Equalization and histogram specification.' },
  { id: 'spatial-smoothing', unit: 2, label: 'Spatial smoothing', description: 'Linear averaging, Gaussian, and order-statistic filters.' },
  { id: 'spatial-sharpening', unit: 2, label: 'Spatial sharpening', description: 'Laplacian, gradient, high-pass, unsharp mask, and high-boost.' },
  { id: 'geometric', unit: 2, label: 'Magnification', description: 'Replication and bilinear interpolation.' },
  { id: 'frequency-transforms', unit: 3, label: '2-D image transforms', description: 'DFT/FFT, DCT, Haar, and Hadamard coefficient energy.' },
  { id: 'frequency-filtering', unit: 3, label: 'Frequency domain filters', description: 'Ideal, Butterworth, Gaussian, and frequency Laplacian.' },
  { id: 'noise-restoration', unit: 4, label: 'Noise & restoration filters', description: 'Mean families, order statistics, band-reject, and Wiener.' },
  { id: 'compression', unit: 4, label: 'Compression & coding', description: 'Huffman, run-length, IGS coding, and entropy metrics.' },
  { id: 'morphology', unit: 5, label: 'Morphological operations', description: 'Binary erosion, dilation, opening, closing, and skeletons.' },
  { id: 'edge-detection', unit: 6, label: 'Edge & line detection', description: 'Derivative operators, Canny, and Hough transform.' },
  { id: 'thresholding-region', unit: 6, label: 'Thresholding & regions', description: 'Global, Otsu, adaptive thresholding, region growing, and split-and-merge.' },
  { id: 'representation-description', unit: 7, label: 'Descriptors & recognition', description: 'Chain codes, Fourier descriptors, texture, and classification.' },
];

export function getUnitMeta(unitId: UnitId): UnitMeta {
  const found = UNITS.find((u) => u.id === unitId);
  if (!found) {
    throw new Error(`Unknown unit id: ${unitId}`);
  }
  return found;
}

export function getFamilyMeta(familyId: string): FamilyMeta | undefined {
  return FAMILIES.find((f) => f.id === familyId);
}
