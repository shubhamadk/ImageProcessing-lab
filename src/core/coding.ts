/** Lossless coding: entropy, Huffman codes, run-length coding and improved gray-scale (IGS) quantization. */

export interface SymbolWeight {
  symbol: string;
  weight: number;
}

/** Entropy in bits per symbol, H = −Σ p log2 p, from weights that need not be normalised. */
export function entropy(weights: ArrayLike<number>): number {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  if (total === 0) return 0;
  let h = 0;
  for (let i = 0; i < weights.length; i++) {
    const p = weights[i] / total;
    if (p > 0) h -= p * Math.log2(p);
  }
  return h;
}

export interface HuffmanResult {
  codes: Record<string, string>;
  /** One entry per source reduction: the sorted list of (label, weight) entering that step, as in a hand-drawn table. */
  reductions: { label: string; weight: number }[][];
  averageLength: number;
  entropy: number;
}

/**
 * Huffman coding. At each step the two smallest weights are merged; the smaller of the two gets bit 0 and the other bit 1.
 * Ties are broken by order of creation (earlier symbols first), so the result is deterministic.
 */
export function huffman(input: SymbolWeight[]): HuffmanResult {
  const items = input.filter((s) => s.weight > 0);
  const total = items.reduce((a, s) => a + s.weight, 0);
  if (items.length === 0) return { codes: {}, reductions: [], averageLength: 0, entropy: 0 };
  if (items.length === 1) return { codes: { [items[0].symbol]: '0' }, reductions: [], averageLength: 1, entropy: 0 };

  interface Node { label: string; weight: number; order: number; symbols: string[]; children?: [Node, Node] }
  let order = 0;
  let nodes: Node[] = items.map((s) => ({ label: s.symbol, weight: s.weight, order: order++, symbols: [s.symbol] }));
  const codes: Record<string, string> = Object.fromEntries(items.map((s) => [s.symbol, '']));
  const reductions: { label: string; weight: number }[][] = [];
  const byWeight = (a: Node, b: Node) => a.weight - b.weight || a.order - b.order;

  while (nodes.length > 1) {
    nodes.sort(byWeight);
    // hand-drawn tables list the largest weight first, and equal weights in their original order
    reductions.push([...nodes].sort((a, b) => b.weight - a.weight || a.order - b.order).map((n) => ({ label: n.label, weight: n.weight })));
    const [a, b] = nodes; // a is the smaller
    for (const s of a.symbols) codes[s] = '0' + codes[s];
    for (const s of b.symbols) codes[s] = '1' + codes[s];
    const merged: Node = { label: `(${a.label}+${b.label})`, weight: a.weight + b.weight, order: order++, symbols: [...a.symbols, ...b.symbols], children: [a, b] };
    nodes = [merged, ...nodes.slice(2)];
  }
  let avg = 0;
  for (const s of items) avg += (s.weight / total) * codes[s.symbol].length;
  return { codes, reductions, averageLength: avg, entropy: entropy(items.map((s) => s.weight)) };
}

/** Compression ratio C = n1 / n2 and relative redundancy R = 1 − 1/C. */
export function compression(originalBits: number, codedBits: number): { ratio: number; redundancy: number } {
  const ratio = originalBits / codedBits;
  return { ratio, redundancy: 1 - 1 / ratio };
}

export interface Run { value: number; count: number }

/** Run-length encode a sequence (for an image, scan it row by row). Runs do not stop at row ends unless `width` is given. */
export function rleEncode(data: ArrayLike<number>, width?: number): Run[] {
  const runs: Run[] = [];
  for (let i = 0; i < data.length; ) {
    const rowEnd = width ? (Math.floor(i / width) + 1) * width : data.length;
    let j = i + 1;
    while (j < rowEnd && data[j] === data[i]) j++;
    runs.push({ value: data[i], count: j - i });
    i = j;
  }
  return runs;
}

export function rleDecode(runs: Run[]): number[] {
  const out: number[] = [];
  for (const r of runs) for (let k = 0; k < r.count; k++) out.push(r.value);
  return out;
}

/** Bits needed to store each run as a fixed-width (value, count) pair. */
export function rleBits(runs: Run[], valueBits: number, countBits: number): number {
  return runs.length * (valueBits + countBits);
}

/**
 * IGS quantization of 8-bit values to `bits` bits, scanning in the given order. A pixel's low-order bits that the
 * quantizer would throw away are added to the next pixel first, which breaks up false contours. A pixel whose
 * top `bits` bits are all ones is left as it is, to avoid overflow.
 */
export function igsQuantize(values: ArrayLike<number>, bits: number): Uint8Array {
  const shift = 8 - bits;
  const mask = (1 << shift) - 1;
  const top = ((1 << bits) - 1) << shift;
  const out = new Uint8Array(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const p = Math.min(255, Math.max(0, Math.round(values[i])));
    sum = (p & top) === top ? p : p + (sum & mask);
    out[i] = sum >> shift;
  }
  return out;
}

/** Plain quantization to `bits` bits: keep the top bits. */
export function plainQuantize(values: ArrayLike<number>, bits: number): Uint8Array {
  const shift = 8 - bits;
  return Uint8Array.from(values as ArrayLike<number>, (v) => Math.min(255, Math.max(0, Math.round(v))) >> shift);
}
