/** Theory pages that exist. A test checks that this list and the MDX files match. */
export interface TheoryEntry {
  id: string;
  title: string;
  unit: number | null;
  keywords: string[];
  kind: 'topic' | 'compare';
}

export const theoryEntries: TheoryEntry[] = [
  {
    "id": "unit2/bit-plane-slicing",
    "title": "Bit-plane slicing",
    "unit": 2,
    "keywords": [
      "bit plane",
      "binary",
      "bits",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/contrast-stretching",
    "title": "Contrast stretching",
    "unit": 2,
    "keywords": [
      "contrast",
      "stretch",
      "piecewise linear",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/gamma",
    "title": "Gamma (power-law) transform",
    "unit": 2,
    "keywords": [
      "gamma",
      "power law",
      "brightness",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/gaussian-filter",
    "title": "Gaussian filter",
    "unit": 2,
    "keywords": [
      "gaussian",
      "blur",
      "smoothing",
      "sigma"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/gradient-filters",
    "title": "Gradient filters: Roberts, Prewitt and Sobel",
    "unit": 2,
    "keywords": [
      "gradient",
      "roberts",
      "prewitt",
      "sobel",
      "edge detection",
      "first derivative"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/high-boost",
    "title": "High-boost filtering",
    "unit": 2,
    "keywords": [
      "high boost",
      "sharpening",
      "amplification"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/high-pass",
    "title": "High-pass filtering",
    "unit": 2,
    "keywords": [
      "high pass",
      "sharpening",
      "kernel sum",
      "high frequency"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/histogram-equalization",
    "title": "Histogram equalization",
    "unit": 2,
    "keywords": [
      "histogram",
      "equalization",
      "cdf",
      "contrast"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/histogram-specification",
    "title": "Histogram specification (matching)",
    "unit": 2,
    "keywords": [
      "histogram",
      "specification",
      "matching",
      "target"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/intensity-slicing",
    "title": "Intensity-level slicing",
    "unit": 2,
    "keywords": [
      "slicing",
      "highlight",
      "band",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/laplacian",
    "title": "Laplacian",
    "unit": 2,
    "keywords": [
      "laplacian",
      "second derivative",
      "sharpening",
      "edges"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/log-transform",
    "title": "Log and inverse log transforms",
    "unit": 2,
    "keywords": [
      "log",
      "logarithm",
      "inverse log",
      "dynamic range",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/magnification",
    "title": "Magnification: replication and interpolation",
    "unit": 2,
    "keywords": [
      "magnification",
      "zoom",
      "replication",
      "interpolation",
      "bilinear",
      "resizing"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/mean-filter",
    "title": "Mean and weighted mean filters",
    "unit": 2,
    "keywords": [
      "mean",
      "average",
      "smoothing",
      "blur",
      "weighted",
      "box filter"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/median-filter",
    "title": "Median filter",
    "unit": 2,
    "keywords": [
      "median",
      "order statistic",
      "salt and pepper",
      "impulse noise",
      "nonlinear"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/min-max-filters",
    "title": "Min and max filters",
    "unit": 2,
    "keywords": [
      "minimum",
      "maximum",
      "order statistic",
      "erosion",
      "dilation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/negative",
    "title": "Image negative",
    "unit": 2,
    "keywords": [
      "negative",
      "invert",
      "reverse",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/thresholding",
    "title": "Thresholding",
    "unit": 2,
    "keywords": [
      "threshold",
      "binary",
      "segmentation",
      "point operation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit2/unsharp-masking",
    "title": "Unsharp masking",
    "unit": 2,
    "keywords": [
      "unsharp",
      "mask",
      "sharpening",
      "blur"
    ],
    "kind": "topic"
  },
  {
    "id": "unit3/band-filters",
    "title": "Band-reject and band-pass filters",
    "unit": 3,
    "keywords": [
      "band reject",
      "band pass",
      "notch",
      "periodic noise",
      "frequency domain"
    ],
    "kind": "topic"
  },
  {
    "id": "unit3/fourier-spectrum",
    "title": "Fourier transform: magnitude and phase spectra",
    "unit": 3,
    "keywords": [
      "fourier",
      "dft",
      "fft",
      "spectrum",
      "magnitude",
      "phase",
      "frequency"
    ],
    "kind": "topic"
  },
  {
    "id": "unit3/frequency-filters",
    "title": "Ideal, Butterworth and Gaussian frequency filters",
    "unit": 3,
    "keywords": [
      "ideal",
      "butterworth",
      "gaussian",
      "low pass",
      "high pass",
      "cutoff",
      "ringing",
      "frequency filter"
    ],
    "kind": "topic"
  },
  {
    "id": "unit3/frequency-laplacian",
    "title": "The Laplacian in the frequency domain",
    "unit": 3,
    "keywords": [
      "laplacian",
      "frequency domain",
      "second derivative",
      "sharpening"
    ],
    "kind": "topic"
  },
  {
    "id": "unit3/transform-coding",
    "title": "Transform coding: DCT, Haar and Hadamard",
    "unit": 3,
    "keywords": [
      "dct",
      "haar",
      "hadamard",
      "transform",
      "compression",
      "coefficients",
      "jpeg"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/degradation-restoration",
    "title": "Degradation, inverse filtering and Wiener filtering",
    "unit": 4,
    "keywords": [
      "degradation",
      "blur",
      "inverse filter",
      "wiener filter",
      "restoration",
      "deconvolution"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/huffman-coding",
    "title": "Entropy and Huffman coding",
    "unit": 4,
    "keywords": [
      "huffman",
      "entropy",
      "average code length",
      "compression ratio",
      "lossless",
      "coding",
      "redundancy"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/noise-models",
    "title": "Noise models",
    "unit": 4,
    "keywords": [
      "noise",
      "gaussian",
      "salt and pepper",
      "rayleigh",
      "exponential",
      "erlang",
      "gamma",
      "uniform",
      "periodic",
      "degradation"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/order-restoration-filters",
    "title": "Order-statistic restoration filters",
    "unit": 4,
    "keywords": [
      "median",
      "min",
      "max",
      "midpoint",
      "alpha-trimmed",
      "order statistic",
      "restoration"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/restoration-mean-filters",
    "title": "Restoration mean filters",
    "unit": 4,
    "keywords": [
      "arithmetic mean",
      "geometric mean",
      "harmonic mean",
      "contraharmonic",
      "restoration",
      "noise removal"
    ],
    "kind": "topic"
  },
  {
    "id": "unit4/run-length-igs",
    "title": "Run-length coding and IGS quantization",
    "unit": 4,
    "keywords": [
      "run length",
      "rle",
      "igs",
      "quantization",
      "false contour",
      "coding"
    ],
    "kind": "topic"
  },
  {
    "id": "compare/ideal-vs-butterworth-vs-gaussian",
    "title": "Ideal against Butterworth against Gaussian",
    "unit": null,
    "keywords": [
      "ideal",
      "butterworth",
      "gaussian",
      "ringing",
      "cutoff",
      "compare",
      "frequency filter"
    ],
    "kind": "compare"
  },
  {
    "id": "compare/laplacian-vs-unsharp",
    "title": "Laplacian sharpening against unsharp masking",
    "unit": null,
    "keywords": [
      "laplacian",
      "unsharp",
      "sharpening",
      "compare",
      "high boost"
    ],
    "kind": "compare"
  },
  {
    "id": "compare/mean-vs-median",
    "title": "Mean against median",
    "unit": null,
    "keywords": [
      "mean",
      "median",
      "compare",
      "noise",
      "smoothing"
    ],
    "kind": "compare"
  },
  {
    "id": "compare/spatial-vs-frequency",
    "title": "Spatial against frequency domain filtering",
    "unit": null,
    "keywords": [
      "spatial",
      "frequency",
      "convolution theorem",
      "compare",
      "filtering",
      "fft"
    ],
    "kind": "compare"
  }
];

export const availableTheory = new Set(theoryEntries.map((e) => e.id));
