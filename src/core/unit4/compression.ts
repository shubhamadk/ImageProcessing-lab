import { computeHistogram256 } from '../image.ts';

export interface HuffmanSummary {
  readonly entropy: number;
  readonly averageLength: number;
  readonly originalBits: number;
  readonly encodedBits: number;
  readonly compressionRatio: number;
  readonly redundancy: number;
  readonly codes: Map<number, string>;
  readonly codeLengthMap: Float64Array;
}

interface HuffmanNode {
  readonly symbol: number | null;
  readonly freq: number;
  readonly left: HuffmanNode | null;
  readonly right: HuffmanNode | null;
}

/**
 * Builds a canonical-style Huffman tree from symbol frequencies and computes exact
 * entropy, average code length, compression ratio, and relative data redundancy.
 */
export function analyzeHuffmanCoding(plane: ArrayLike<number>): HuffmanSummary {
  const n = plane.length;
  const hist = computeHistogram256(plane);
  const nodes: HuffmanNode[] = [];

  for (let sym = 0; sym < 256; sym++) {
    const freq = hist[sym] ?? 0;
    if (freq > 0) {
      nodes.push({ symbol: sym, freq, left: null, right: null });
    }
  }

  const codes = new Map<number, string>();
  if (nodes.length === 0) {
    return {
      entropy: 0,
      averageLength: 0,
      originalBits: 0,
      encodedBits: 0,
      compressionRatio: 1,
      redundancy: 0,
      codes,
      codeLengthMap: new Float64Array(n),
    };
  }

  if (nodes.length === 1) {
    codes.set(nodes[0]!.symbol!, '0');
  } else {
    const queue = [...nodes];
    while (queue.length > 1) {
      queue.sort((a, b) => a.freq - b.freq);
      const left = queue.shift()!;
      const right = queue.shift()!;
      queue.push({
        symbol: null,
        freq: left.freq + right.freq,
        left,
        right,
      });
    }
    const assign = (node: HuffmanNode, prefix: string) => {
      if (node.symbol !== null) {
        codes.set(node.symbol, prefix || '0');
        return;
      }
      if (node.left) assign(node.left, `${prefix}0`);
      if (node.right) assign(node.right, `${prefix}1`);
    };
    assign(queue[0]!, '');
  }

  let entropy = 0;
  let encodedBits = 0;
  for (let sym = 0; sym < 256; sym++) {
    const freq = hist[sym] ?? 0;
    if (freq === 0) continue;
    const p = freq / n;
    entropy -= p * Math.log2(p);
    const len = codes.get(sym)?.length ?? 8;
    encodedBits += freq * len;
  }

  const originalBits = n * 8;
  const averageLength = encodedBits / n;
  const compressionRatio = encodedBits > 0 ? originalBits / encodedBits : 1;
  const redundancy = 1 - 1 / compressionRatio;

  // Visualize code length per pixel (shorter codes dark, longer rare codes brighter)
  let maxLen = 1;
  for (const code of codes.values()) {
    if (code.length > maxLen) maxLen = code.length;
  }
  const codeLengthMap = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const sym = Math.max(0, Math.min(255, Math.round(plane[i] ?? 0)));
    const len = codes.get(sym)?.length ?? 0;
    codeLengthMap[i] = (len / maxLen) * 255;
  }

  return {
    entropy,
    averageLength,
    originalBits,
    encodedBits,
    compressionRatio,
    redundancy,
    codes,
    codeLengthMap,
  };
}

export interface RleSummary {
  readonly runs: ReadonlyArray<{ readonly value: number; readonly count: number }>;
  readonly originalBytes: number;
  readonly encodedBytes: number;
  readonly compressionRatio: number;
  readonly decoded: Uint8ClampedArray;
}

/**
 * Scanline Run-Length Encoding (max run length 255 per tuple, matching CSC321 lab manual).
 */
export function runLengthEncodeDecode(
  plane: ArrayLike<number>,
  quantizeStep = 1,
): RleSummary {
  const n = plane.length;
  const step = Math.max(1, Math.round(quantizeStep));
  const quantized = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(255, Math.round(plane[i] ?? 0)));
    quantized[i] = Math.min(255, Math.floor(v / step) * step);
  }

  const runs: Array<{ value: number; count: number }> = [];
  let i = 0;
  while (i < n) {
    const value = quantized[i] ?? 0;
    let count = 1;
    while (i + count < n && (quantized[i + count] ?? 0) === value && count < 255) {
      count++;
    }
    runs.push({ value, count });
    i += count;
  }

  const decoded = new Uint8ClampedArray(n);
  let pos = 0;
  for (const r of runs) {
    for (let k = 0; k < r.count && pos < n; k++) {
      decoded[pos++] = r.value;
    }
  }

  const originalBytes = n;
  const encodedBytes = runs.length * 2; // 1 byte count + 1 byte value
  const compressionRatio = encodedBytes > 0 ? originalBytes / encodedBytes : 1;

  return {
    runs,
    originalBytes,
    encodedBytes,
    compressionRatio,
    decoded,
  };
}

/**
 * Improved Gray Scale (IGS) 4-bit coding:
 * - 'floyd-steinberg': 4-bit quantization (16 levels) with Floyd-Steinberg error diffusion (7/16, 3/16, 5/16, 1/16)
 * - 'carry-sum': classic Gonzalez & Woods IGS carry-sum of lower 4 bits before truncating to upper 4 bits
 */
export function igsEncodeDecode(
  plane: ArrayLike<number>,
  width: number,
  height: number,
  variant: 'floyd-steinberg' | 'carry-sum' = 'floyd-steinberg',
): { output: Float64Array; bitsPerPixel: number; compressionRatio: number } {
  const n = width * height;
  const out = new Float64Array(n);

  if (variant === 'carry-sum') {
    let prevSum = 0;
    for (let i = 0; i < n; i++) {
      const f = Math.max(0, Math.min(255, Math.round(plane[i] ?? 0)));
      // When upper 4 bits are all 1s (>= 240), do not add lower-bit carry
      const sum = f >= 240 ? f : f + (prevSum & 0x0f);
      prevSum = sum;
      const q4 = (sum >> 4) & 0x0f;
      out[i] = q4 * 16;
    }
    return { output: out, bitsPerPixel: 4, compressionRatio: 2 };
  }

  const buf = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    buf[i] = plane[i] ?? 0;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const val = Math.max(0, Math.min(255, buf[idx] ?? 0));
      const q4 = Math.min(15, Math.floor(val / 16));
      const recon = q4 * 16;
      out[idx] = recon;
      const err = val - recon;

      if (x + 1 < width) buf[idx + 1] = (buf[idx + 1] ?? 0) + (err * 7) / 16;
      if (y + 1 < height) {
        if (x - 1 >= 0) buf[(y + 1) * width + (x - 1)] = (buf[(y + 1) * width + (x - 1)] ?? 0) + (err * 3) / 16;
        buf[(y + 1) * width + x] = (buf[(y + 1) * width + x] ?? 0) + (err * 5) / 16;
        if (x + 1 < width) buf[(y + 1) * width + (x + 1)] = (buf[(y + 1) * width + (x + 1)] ?? 0) + (err * 1) / 16;
      }
    }
  }

  return { output: out, bitsPerPixel: 4, compressionRatio: 2 };
}
