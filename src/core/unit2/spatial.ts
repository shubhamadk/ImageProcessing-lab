import { sampleWithBorder } from '../border.ts';
import type { BorderMode } from '../types.ts';

export type FilterOperation = 'correlation' | 'convolution';

export interface SpatialKernel {
  readonly rows: number;
  readonly cols: number;
  readonly weights: number[];
  readonly divisor: number;
}

/**
 * Applies a 2-D spatial filter kernel in floating point.
 * `correlation`: sum_{s,t} w(s,t) * f(y + s, x + t)
 * `convolution`: rotates the kernel by 180 degrees before correlation.
 */
export function applySpatialKernel(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  kernel: SpatialKernel,
  borderMode: BorderMode,
  operation: FilterOperation = 'correlation',
): Float64Array {
  const out = new Float64Array(width * height);
  const halfR = Math.floor(kernel.rows / 2);
  const halfC = Math.floor(kernel.cols / 2);
  const div = kernel.divisor === 0 ? 1 : kernel.divisor;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let kr = 0; kr < kernel.rows; kr++) {
        const dy = kr - halfR;
        for (let kc = 0; kc < kernel.cols; kc++) {
          const dx = kc - halfC;
          const weightIdx =
            operation === 'convolution'
              ? (kernel.rows - 1 - kr) * kernel.cols + (kernel.cols - 1 - kc)
              : kr * kernel.cols + kc;
          const w = kernel.weights[weightIdx] ?? 0;
          const px = sampleWithBorder(plane, width, height, x + dx, y + dy, borderMode);
          acc += w * px;
        }
      }
      out[y * width + x] = acc / div;
    }
  }
  return out;
}

export function buildBoxKernel(size: number): SpatialKernel {
  const s = Math.max(3, size | 1);
  const count = s * s;
  return {
    rows: s,
    cols: s,
    weights: new Array<number>(count).fill(1),
    divisor: count,
  };
}

export function buildWeightedMeanKernel(): SpatialKernel {
  return {
    rows: 3,
    cols: 3,
    weights: [1, 2, 1, 2, 4, 2, 1, 2, 1],
    divisor: 16,
  };
}

export function buildGaussianKernel(size: number, sigma: number): SpatialKernel {
  const s = Math.max(3, size | 1);
  const half = Math.floor(s / 2);
  const sig = Math.max(0.2, sigma);
  const twoSigma2 = 2 * sig * sig;
  const weights: number[] = [];
  let sum = 0;

  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const val = Math.exp(-(dx * dx + dy * dy) / twoSigma2);
      weights.push(val);
      sum += val;
    }
  }

  return {
    rows: s,
    cols: s,
    weights,
    divisor: sum,
  };
}

export type OrderKind = 'median' | 'min' | 'max';

export function applyOrderFilter(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  size: number,
  borderMode: BorderMode,
  kind: OrderKind,
): Float64Array {
  const s = Math.max(3, size | 1);
  const half = Math.floor(s / 2);
  const out = new Float64Array(width * height);
  const windowVals = new Float64Array(s * s);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let idx = 0;
      for (let dy = -half; dy <= half; dy++) {
        for (let dx = -half; dx <= half; dx++) {
          windowVals[idx++] = sampleWithBorder(plane, width, height, x + dx, y + dy, borderMode);
        }
      }
      windowVals.sort();
      if (kind === 'min') {
        out[y * width + x] = windowVals[0] ?? 0;
      } else if (kind === 'max') {
        out[y * width + x] = windowVals[windowVals.length - 1] ?? 0;
      } else {
        const mid = Math.floor(windowVals.length / 2);
        out[y * width + x] = windowVals[mid] ?? 0;
      }
    }
  }
  return out;
}

export function getLaplacianKernel(variant: '4-neighbor' | '8-neighbor'): SpatialKernel {
  if (variant === '8-neighbor') {
    return {
      rows: 3,
      cols: 3,
      weights: [1, 1, 1, 1, -8, 1, 1, 1, 1],
      divisor: 1,
    };
  }
  return {
    rows: 3,
    cols: 3,
    weights: [0, 1, 0, 1, -4, 1, 0, 1, 0],
    divisor: 1,
  };
}

export function applyLaplacian(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  variant: '4-neighbor' | '8-neighbor',
  mode: 'sharpen' | 'response-abs' | 'response-shift',
  borderMode: BorderMode,
): Float64Array {
  const kernel = getLaplacianKernel(variant);
  const resp = applySpatialKernel(plane, width, height, kernel, borderMode, 'correlation');

  if (mode === 'sharpen') {
    const out = new Float64Array(resp.length);
    for (let i = 0; i < resp.length; i++) {
      // Negative center kernel => c = -1 => g = f - laplacian
      out[i] = (plane[i] ?? 0) - (resp[i] ?? 0);
    }
    return out;
  }

  if (mode === 'response-shift') {
    const out = new Float64Array(resp.length);
    for (let i = 0; i < resp.length; i++) {
      out[i] = 128 + (resp[i] ?? 0) * 0.5;
    }
    return out;
  }

  // response-abs scaled to [0, 255]
  let maxAbs = 0;
  const absArr = new Float64Array(resp.length);
  for (let i = 0; i < resp.length; i++) {
    const v = Math.abs(resp[i] ?? 0);
    absArr[i] = v;
    if (v > maxAbs) maxAbs = v;
  }
  if (maxAbs > 0) {
    const scale = 255 / maxAbs;
    for (let i = 0; i < absArr.length; i++) {
      absArr[i] = (absArr[i] ?? 0) * scale;
    }
  }
  return absArr;
}

export type GradientOperator = 'sobel' | 'prewitt' | 'roberts';

export function getGradientKernels(operator: GradientOperator): {
  gx: SpatialKernel;
  gy: SpatialKernel;
} {
  if (operator === 'roberts') {
    // 2x2 placed in 3x3 padded at center/bottom-right so correlation centers cleanly at (x, y)
    return {
      gx: { rows: 3, cols: 3, weights: [0, 0, 0, 0, 1, 0, 0, 0, -1], divisor: 1 },
      gy: { rows: 3, cols: 3, weights: [0, 0, 0, 0, 0, 1, 0, -1, 0], divisor: 1 },
    };
  }
  if (operator === 'prewitt') {
    return {
      gx: { rows: 3, cols: 3, weights: [-1, 0, 1, -1, 0, 1, -1, 0, 1], divisor: 1 },
      gy: { rows: 3, cols: 3, weights: [-1, -1, -1, 0, 0, 0, 1, 1, 1], divisor: 1 },
    };
  }
  return {
    gx: { rows: 3, cols: 3, weights: [-1, 0, 1, -2, 0, 2, -1, 0, 1], divisor: 1 },
    gy: { rows: 3, cols: 3, weights: [-1, -2, -1, 0, 0, 0, 1, 2, 1], divisor: 1 },
  };
}

export function applyGradientFilter(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  operator: GradientOperator,
  magnitudeMode: 'l2' | 'l1',
  borderMode: BorderMode,
): Float64Array {
  const { gx, gy } = getGradientKernels(operator);
  const respX = applySpatialKernel(plane, width, height, gx, borderMode, 'correlation');
  const respY = applySpatialKernel(plane, width, height, gy, borderMode, 'correlation');
  const out = new Float64Array(plane.length);

  for (let i = 0; i < out.length; i++) {
    const vx = respX[i] ?? 0;
    const vy = respY[i] ?? 0;
    out[i] = magnitudeMode === 'l1' ? Math.abs(vx) + Math.abs(vy) : Math.hypot(vx, vy);
  }
  return out;
}

export function getHighPassKernel(variant: 'standard' | 'strong'): SpatialKernel {
  if (variant === 'strong') {
    return {
      rows: 3,
      cols: 3,
      weights: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
      divisor: 1,
    };
  }
  // Symmetric sharpening high-pass kernel (corrected from asymmetric notebook typo)
  return {
    rows: 3,
    cols: 3,
    weights: [1, -2, 1, -2, 5, -2, 1, -2, 1],
    divisor: 1,
  };
}

export function applyUnsharpOrHighBoost(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  sigma: number,
  amount: number,
  mode: 'unsharp' | 'high-boost',
  borderMode: BorderMode,
): Float64Array {
  const blurKernel = buildGaussianKernel(5, sigma);
  const blurred = applySpatialKernel(plane, width, height, blurKernel, borderMode, 'correlation');
  const out = new Float64Array(plane.length);

  for (let i = 0; i < out.length; i++) {
    const f = plane[i] ?? 0;
    const fLow = blurred[i] ?? 0;
    if (mode === 'high-boost') {
      // g = A * f - f_low = (A - 1) * f + (f - f_low), where A = amount >= 1
      out[i] = amount * f - fLow;
    } else {
      // g = f + k * (f - f_low)
      out[i] = f + amount * (f - fLow);
    }
  }
  return out;
}
