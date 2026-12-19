import { resolveBorderIndex } from './border.ts';
import { clampByte } from './image.ts';
import { getGradientKernels, type GradientOperator } from './unit2/spatial.ts';
import { buildStructuringElement } from './unit5/morphology.ts';
import type { BorderMode } from './types.ts';
import { resolveBinaryInput, resolveSeShape } from '../methods/unit5/helpers.ts';
import type { MethodDefinition, ParamValue } from '../methods/types.ts';

export interface NeighborCell {
  readonly dx: number;
  readonly dy: number;
  readonly sourceX: number;
  readonly sourceY: number;
  readonly resolvedX: number;
  readonly resolvedY: number;
  readonly isBorderPadded: boolean;
  readonly value: number;
  readonly weight?: number;
  readonly product?: number;
}

export interface PixelInspection {
  readonly x: number;
  readonly y: number;
  readonly inputValue: number;
  readonly outputValue: number;
  readonly kind: 'kernel' | 'order' | 'point';
  readonly borderMode: BorderMode;
  readonly operation?: 'correlation' | 'convolution';
  readonly neighborhood?: NeighborCell[];
  readonly gridSize?: number;
  readonly divisor?: number;
  readonly sumOfProducts?: number;
  readonly sortedValues?: number[];
  readonly selectedRank?: number;
  readonly rawResult: number;
  readonly roundedResult: number;
  readonly clippedResult: number;
  readonly steps: string[];
}

export function inspectPixelForMethod(
  method: MethodDefinition,
  plane: ArrayLike<number>,
  outputPlane: ArrayLike<number>,
  width: number,
  height: number,
  x: number,
  y: number,
  params: Record<string, ParamValue>,
  borderMode: BorderMode,
): PixelInspection {
  const safeX = Math.max(0, Math.min(width - 1, x));
  const safeY = Math.max(0, Math.min(height - 1, y));
  const idx = safeY * width + safeX;
  const inputValue = Math.round(plane[idx] ?? 0);
  const outputValue = Math.round(outputPlane[idx] ?? 0);

  // Morphological binary erosion / dilation pixel inspection
  if (method.id === 'morph-erosion' || method.id === 'morph-dilation') {
    const { binary, thresholdUsed, modeLabel } = resolveBinaryInput(plane, params);
    const seShape = resolveSeShape(params.seShape);
    const seSize = Math.max(3, Number(params.seSize ?? 3) | 1);
    const se = buildStructuringElement(seShape, seSize);
    const half = Math.floor(se.rows / 2);
    const isErode = method.id === 'morph-erosion';
    const neighborhood: NeighborCell[] = [];
    let activeTotal = 0;
    let activeFg = 0;

    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const sx = safeX + dx;
        const sy = safeY + dy;
        const inBounds = sx >= 0 && sx < width && sy >= 0 && sy < height;
        const bit = inBounds ? (binary[sy * width + sx] ?? 0) : 0;
        // Dilation checks the reflected structuring element
        const kr = isErode ? dy + half : half - dy;
        const kc = isErode ? dx + half : half - dx;
        const isActive = se.values[kr * se.cols + kc] === 1;
        if (isActive) {
          activeTotal++;
          if (bit === 1) activeFg++;
        }
        neighborhood.push({
          dx,
          dy,
          sourceX: sx,
          sourceY: sy,
          resolvedX: inBounds ? sx : -1,
          resolvedY: inBounds ? sy : -1,
          isBorderPadded: !inBounds,
          value: bit,
        });
      }
    }

    const expectedBit = isErode ? (activeFg === activeTotal ? 1 : 0) : (activeFg > 0 ? 1 : 0);
    const expectedValue = expectedBit * 255;
    const resultBit = outputValue >= 128 ? 1 : 0;
    return {
      x: safeX,
      y: safeY,
      inputValue,
      outputValue,
      kind: 'order',
      borderMode: 'zero',
      neighborhood,
      gridSize: se.rows,
      rawResult: expectedValue,
      roundedResult: expectedValue,
      clippedResult: expectedValue,
      steps: [
        `Binarize image (${modeLabel}) using T=${thresholdUsed}.`,
        `SE: ${seShape} (${se.rows}×${se.cols}, ${activeTotal} active cells${isErode ? '' : ', reflected'}). Active foreground count: ${activeFg} of ${activeTotal}.`,
        isErode
          ? `Erosion outputs 1 (255) only if all ${activeTotal} active SE cells are 1 (${activeFg}/${activeTotal} matched).`
          : `Dilation outputs 1 (255) if at least one active SE cell is 1 (${activeFg}/${activeTotal} matched).`,
        `Result at (col=${safeX}, row=${safeY}) is ${resultBit} (${outputValue}).`,
      ],
    };
  }
  // Unit 4 non-linear spatial restoration filters (geometric, harmonic, contraharmonic, midpoint, alpha-trimmed)
  if (
    method.id === 'geometric-mean' ||
    method.id === 'harmonic-mean' ||
    method.id === 'contraharmonic-mean' ||
    method.id === 'midpoint-filter' ||
    method.id === 'alpha-trimmed-mean'
  ) {
    const size = Math.max(3, Number(params.size ?? 3) | 1);
    const half = Math.floor(size / 2);
    const neighborhood: NeighborCell[] = [];
    const values: number[] = [];

    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const sx = safeX + dx;
        const sy = safeY + dy;
        const rx = resolveBorderIndex(sx, width, borderMode);
        const ry = resolveBorderIndex(sy, height, borderMode);
        const isBorderPadded = rx !== sx || ry !== sy;
        const value = rx < 0 || ry < 0 ? 0 : Math.round(plane[ry * width + rx] ?? 0);
        values.push(value);
        neighborhood.push({
          dx,
          dy,
          sourceX: sx,
          sourceY: sy,
          resolvedX: rx,
          resolvedY: ry,
          isBorderPadded,
          value,
        });
      }
    }

    const mn = values.length;
    const sortedValues = [...values].sort((a, b) => a - b);
    let rawResult = 0;
    const steps: string[] = [
      `Collect ${size}×${size} (${mn}) neighbourhood around (col=${safeX}, row=${safeY}) using ${borderMode} border handling.`,
    ];

    if (method.id === 'geometric-mean') {
      const hasZero = values.some((v) => v <= 0);
      if (hasZero) {
        rawResult = 0;
        steps.push('Window contains at least one 0 pixel → product is 0 → output = 0.');
      } else {
        const logSum = values.reduce((acc, v) => acc + Math.log(v), 0);
        rawResult = Math.exp(logSum / mn);
        steps.push(`exp((Σ ln g) / ${mn}) = exp(${(logSum / mn).toFixed(4)}) = ${rawResult.toFixed(3)}.`);
      }
    } else if (method.id === 'harmonic-mean') {
      const hasZero = values.some((v) => v <= 0);
      if (hasZero) {
        rawResult = 0;
        steps.push('Window contains a 0 pixel → 1/0 diverges → harmonic mean outputs 0.');
      } else {
        const invSum = values.reduce((acc, v) => acc + 1 / v, 0);
        rawResult = mn / invSum;
        steps.push(`${mn} / Σ(1 / g) = ${mn} / ${invSum.toFixed(5)} = ${rawResult.toFixed(3)}.`);
      }
    } else if (method.id === 'contraharmonic-mean') {
      const q = Number(params.orderQ ?? 1.5);
      const zeroPenalty = q < 0 && values.some((v) => v <= 0);
      if (zeroPenalty) {
        rawResult = 0;
        steps.push(`Order Q=${q} < 0 with a 0 pixel in window → outputs 0.`);
      } else {
        let num = 0;
        let den = 0;
        for (const v of values) {
          if (v === 0 && q === 0) {
            den += 1;
            continue;
          }
          num += Math.pow(Math.max(0, v), q + 1);
          den += Math.pow(Math.max(0, v), q);
        }
        rawResult = den === 0 ? 0 : num / den;
        steps.push(
          `Σ g^(Q+1) / Σ g^Q with Q=${q}: ${num.toFixed(2)} / ${den.toFixed(2)} = ${rawResult.toFixed(3)}.`,
        );
      }
    } else if (method.id === 'midpoint-filter') {
      const minV = sortedValues[0] ?? 0;
      const maxV = sortedValues[mn - 1] ?? 0;
      rawResult = 0.5 * (minV + maxV);
      steps.push(`Sort ascending: [${sortedValues.join(', ')}].`);
      steps.push(`0.5 × (min ${minV} + max ${maxV}) = ${rawResult.toFixed(2)}.`);
    } else {
      const trimD = Math.max(0, Math.min(mn - 1, Math.round(Number(params.trimD ?? 4) / 2) * 2));
      const trimEach = Math.floor(trimD / 2);
      const kept = sortedValues.slice(trimEach, mn - trimEach);
      rawResult = kept.length > 0 ? kept.reduce((a, b) => a + b, 0) / kept.length : 0;
      steps.push(`Sort ascending: [${sortedValues.join(', ')}].`);
      steps.push(
        `Drop ${trimEach} lowest and ${trimEach} highest (d=${trimD}); average ${kept.length} values = ${rawResult.toFixed(3)}.`,
      );
    }

    const roundedResult = Math.round(rawResult);
    const clippedResult = clampByte(roundedResult);
    steps.push(`Round (${roundedResult}) and clip to [0, 255] → ${clippedResult}.`);

    return {
      x: safeX,
      y: safeY,
      inputValue,
      outputValue,
      kind: 'order',
      borderMode,
      neighborhood,
      gridSize: size,
      sortedValues:
        method.id === 'midpoint-filter' || method.id === 'alpha-trimmed-mean'
          ? sortedValues
          : undefined,
      rawResult,
      roundedResult,
      clippedResult,
      steps,
    };
  }

  // Order-statistic methods (median, min, max)
  if (method.id === 'median-filter' || method.id === 'min-filter' || method.id === 'max-filter') {
    const size = Math.max(3, Number(params.size ?? 3) | 1);
    const half = Math.floor(size / 2);
    const neighborhood: NeighborCell[] = [];
    const values: number[] = [];

    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const sx = safeX + dx;
        const sy = safeY + dy;
        const rx = resolveBorderIndex(sx, width, borderMode);
        const ry = resolveBorderIndex(sy, height, borderMode);
        const isBorderPadded = rx !== sx || ry !== sy;
        const value = rx < 0 || ry < 0 ? 0 : Math.round(plane[ry * width + rx] ?? 0);
        values.push(value);
        neighborhood.push({
          dx,
          dy,
          sourceX: sx,
          sourceY: sy,
          resolvedX: rx,
          resolvedY: ry,
          isBorderPadded,
          value,
        });
      }
    }

    const sortedValues = [...values].sort((a, b) => a - b);
    const selectedRank =
      method.id === 'min-filter'
        ? 0
        : method.id === 'max-filter'
          ? sortedValues.length - 1
          : Math.floor(sortedValues.length / 2);
    const picked = sortedValues[selectedRank] ?? 0;

    return {
      x: safeX,
      y: safeY,
      inputValue,
      outputValue,
      kind: 'order',
      borderMode,
      neighborhood,
      gridSize: size,
      sortedValues,
      selectedRank,
      rawResult: picked,
      roundedResult: picked,
      clippedResult: picked,
      steps: [
        `Collect ${size}×${size} (${sortedValues.length}) neighbourhood pixels around (col=${safeX}, row=${safeY}) using ${borderMode} border handling.`,
        `Sort ascending: [${sortedValues.join(', ')}].`,
        method.id === 'min-filter'
          ? `Select minimum (index 0) = ${picked}.`
          : method.id === 'max-filter'
            ? `Select maximum (index ${sortedValues.length - 1}) = ${picked}.`
            : `Select middle element (index ${selectedRank}) = ${picked}.`,
      ],
    };
  }

  // Dual-kernel gradient magnitude (Sobel / Prewitt / Roberts)
  if (method.id === 'gradient-filter') {
    const op = (params.operator as GradientOperator | undefined) ?? 'sobel';
    const magMode = params.magnitude === 'l1' ? 'l1' : 'l2';
    const { gx: kx, gy: ky } = getGradientKernels(op);
    const halfR = Math.floor(kx.rows / 2);
    const halfC = Math.floor(kx.cols / 2);
    const neighborhood: NeighborCell[] = [];
    let sumX = 0;
    let sumY = 0;

    for (let kr = 0; kr < kx.rows; kr++) {
      const dy = kr - halfR;
      for (let kc = 0; kc < kx.cols; kc++) {
        const dx = kc - halfC;
        const sx = safeX + dx;
        const sy = safeY + dy;
        const rx = resolveBorderIndex(sx, width, borderMode);
        const ry = resolveBorderIndex(sy, height, borderMode);
        const isBorderPadded = rx !== sx || ry !== sy;
        const value = rx < 0 || ry < 0 ? 0 : (plane[ry * width + rx] ?? 0);
        const wx = kx.weights[kr * kx.cols + kc] ?? 0;
        const wy = ky.weights[kr * ky.cols + kc] ?? 0;
        const prodX = value * wx;
        sumX += prodX;
        sumY += value * wy;
        neighborhood.push({
          dx,
          dy,
          sourceX: sx,
          sourceY: sy,
          resolvedX: rx,
          resolvedY: ry,
          isBorderPadded,
          value,
          weight: wx,
          product: prodX,
        });
      }
    }

    const divX = kx.divisor ?? 1;
    const divY = ky.divisor ?? 1;
    const gxVal = sumX / divX;
    const gyVal = sumY / divY;
    const rawResult =
      magMode === 'l1' ? Math.abs(gxVal) + Math.abs(gyVal) : Math.hypot(gxVal, gyVal);
    const roundedResult = Math.round(rawResult);
    const clippedResult = clampByte(roundedResult);
    const opLabel =
      op === 'roberts'
        ? 'Roberts cross (2×2 placed in 3×3)'
        : op === 'prewitt'
          ? 'Prewitt (3×3)'
          : 'Sobel (3×3)';
    const combineStep =
      magMode === 'l1'
        ? `City-block magnitude: |${gxVal.toFixed(2)}| + |${gyVal.toFixed(2)}| = ${rawResult.toFixed(3)}.`
        : `Euclidean magnitude: sqrt((${gxVal.toFixed(2)})² + (${gyVal.toFixed(2)})²) = ${rawResult.toFixed(3)}.`;
    const clipSuffix =
      rawResult > 255
        ? ` (saturated from ${roundedResult} to 255; displayed image is clipped, not rescaled).`
        : '.';

    return {
      x: safeX,
      y: safeY,
      inputValue,
      outputValue,
      kind: 'kernel',
      borderMode,
      operation: 'correlation',
      neighborhood,
      gridSize: kx.rows,
      divisor: divX,
      sumOfProducts: sumX,
      rawResult,
      roundedResult,
      clippedResult,
      steps: [
        `Operator: ${opLabel} via correlation with ${borderMode} border handling (grid shows Gx weights).`,
        `Horizontal response Gx = ${gxVal.toFixed(3)} (weights: [${kx.weights.join(', ')}]).`,
        `Vertical response Gy = ${gyVal.toFixed(3)} (weights: [${ky.weights.join(', ')}]).`,
        combineStep,
        `Round (${roundedResult}) and clip to [0, 255] → ${clippedResult}${clipSuffix}`,
      ],
    };
  }
  // Linear kernel methods
  if (method.kernel) {
    const spec = method.kernel.values(params);
    const halfR = Math.floor(spec.rows / 2);
    const halfC = Math.floor(spec.cols / 2);
    const div = spec.divisor ?? 1;
    const neighborhood: NeighborCell[] = [];
    let sum = 0;

    for (let kr = 0; kr < spec.rows; kr++) {
      const dy = kr - halfR;
      for (let kc = 0; kc < spec.cols; kc++) {
        const dx = kc - halfC;
        const sx = safeX + dx;
        const sy = safeY + dy;
        const rx = resolveBorderIndex(sx, width, borderMode);
        const ry = resolveBorderIndex(sy, height, borderMode);
        const isBorderPadded = rx !== sx || ry !== sy;
        const value = rx < 0 || ry < 0 ? 0 : (plane[ry * width + rx] ?? 0);
        const weightIdx =
          method.kernel.operation === 'convolution'
            ? (spec.rows - 1 - kr) * spec.cols + (spec.cols - 1 - kc)
            : kr * spec.cols + kc;
        const weight = spec.weights[weightIdx] ?? 0;
        const product = value * weight;
        sum += product;
        neighborhood.push({
          dx,
          dy,
          sourceX: sx,
          sourceY: sy,
          resolvedX: rx,
          resolvedY: ry,
          isBorderPadded,
          value,
          weight,
          product,
        });
      }
    }

    const rawRatio = sum / div;
    const isLaplacianSharpen = method.id === 'laplacian' && params.mode === 'sharpen';
    const rawResult = isLaplacianSharpen ? inputValue - rawRatio : rawRatio;
    const roundedResult = Math.round(rawResult);
    const clippedResult = clampByte(roundedResult);

    const steps = [
      `Operation: ${method.kernel.operation} with ${spec.rows}×${spec.cols} kernel and ${borderMode} border handling.`,
      `Weighted sum = ${sum.toFixed(3)}${div !== 1 ? `, divided by ${div.toFixed(3)} = ${rawRatio.toFixed(3)}` : ''}.`,
    ];
    if (isLaplacianSharpen) {
      steps.push(`Subtract Laplacian from input: ${inputValue} - (${rawRatio.toFixed(3)}) = ${rawResult.toFixed(3)}.`);
    }
    steps.push(`Round (${roundedResult}) and clip to [0, 255] → ${clippedResult}.`);

    return {
      x: safeX,
      y: safeY,
      inputValue,
      outputValue,
      kind: 'kernel',
      borderMode,
      operation: method.kernel.operation,
      neighborhood,
      gridSize: spec.rows,
      divisor: div,
      sumOfProducts: sum,
      rawResult,
      roundedResult,
      clippedResult,
      steps,
    };
  }

  // Pointwise / global LUT operations
  return {
    x: safeX,
    y: safeY,
    inputValue,
    outputValue,
    kind: 'point',
    borderMode,
    rawResult: outputValue,
    roundedResult: outputValue,
    clippedResult: outputValue,
    steps: [
      `Read pixel at (col=${safeX}, row=${safeY}): input intensity r = ${inputValue}.`,
      `Apply ${method.name} mapping → output intensity s = ${outputValue}.`,
    ],
  };
}
