import { igsQuantize, plainQuantize } from '../../core/coding';
import { fmt } from '../../core/trace';
import type { MethodMeta, Params, RunFn, TraceFn } from '../types';

export const meta: MethodMeta = {
  id: 'igs-quantize',
  name: 'Quantization: IGS and plain',
  summary: 'Reduces the number of gray levels; IGS adds the dropped bits to the next pixel to hide false contours.',
  unit: 4,
  family: 'quantization',
  input: 'gray',
  params: [
    { key: 'bits', label: 'Bits per pixel (b)', explain: 'The output has 2^b gray levels.', kind: 'int', min: 1, max: 7, step: 1, default: 3 },
    {
      key: 'mode', label: 'Method', kind: 'select', default: 'igs',
      explain: 'Plain quantization keeps the top b bits. IGS also adds the low-order bits of the previous pixel (in scan order) before dropping them.',
      options: [{ value: 'igs', label: 'IGS (improved gray-scale)' }, { value: 'plain', label: 'Plain (keep the top bits)' }],
    },
  ],
  formula: 's_k = \\begin{cases} p_k & \\text{top } b \\text{ bits of } p_k \\text{ all } 1 \\\\ p_k + \\text{(low bits of } s_{k-1}\\text{)} & \\text{otherwise} \\end{cases}, \\qquad q_k = \\text{top } b \\text{ bits of } s_k',
  symbols: ['p_k: the k-th pixel in scan order (rows from left to right)', 's_k: running sum', 'q_k: the output code, b bits', 'In plain quantization q_k is just the top b bits of p_k'],
  effects: {
    noise: 'IGS adds a fine, noise-like texture that replaces the visible contours of plain quantization.',
    detail: 'Smooth gradients keep their look with IGS. Plain quantization shows them as bands.',
    edges: 'Edges are kept in both; IGS can add slight noise along them.',
  },
  whenToUse: 'Use it to compare false contouring in plain quantization with IGS at the same number of bits.',
  sideEffects: 'IGS depends on scan order, and adds a slight grain. The output is stretched to 0–255 for display, so the stored codes are the values divided back down.',
  python: 'def igs(pixels, b):\n    shift = 8 - b; mask = (1 << shift) - 1; top = ((1 << b) - 1) << shift\n    out, s = [], 0\n    for p in pixels:\n        s = p if (p & top) == top else p + (s & mask)\n        out.append(s >> shift)\n    return out',
  theoryId: 'unit4/run-length-igs',
};

const quantize = (input: Float32Array, p: Params) => (p.mode === 'plain' ? plainQuantize(input, Number(p.bits)) : igsQuantize(input, Number(p.bits)));

export const run: RunFn = (input, width, height, params) => {
  const bits = Number(params.bits);
  const q = quantize(input, params);
  const scale = 255 / ((1 << bits) - 1);
  return {
    image: Float32Array.from(q, (v) => v * scale), width, height, display: 'clip', kind: 'gray',
    extras: { note: `${2 ** bits} gray levels, stretched to 0–255 for display. Pixels are scanned row by row.` },
  };
};

export const trace: TraceFn = (input, w, _h, x, y, params) => {
  const bits = Number(params.bits);
  const shift = 8 - bits;
  const mask = (1 << shift) - 1;
  const top = ((1 << bits) - 1) << shift;
  const idx = y * w + x;
  const p = Math.min(255, Math.max(0, Math.round(input[idx])));
  const bin = (v: number) => v.toString(2).padStart(9, '0').slice(1);
  const scale = 255 / ((1 << bits) - 1);
  if (params.mode === 'plain') {
    const q = p >> shift;
    return { x, y, input: p, steps: [`p = ${p} = ${bin(p)}`, `Keep the top ${bits} bits: ${bin(p).slice(0, bits)} = ${q}`, `Shown as ${q} × 255/${(1 << bits) - 1} = ${fmt(q * scale)}`], raw: q * scale };
  }
  let sum = 0;
  let prevLow = 0;
  for (let i = 0; i <= idx; i++) {
    const v = Math.min(255, Math.max(0, Math.round(input[i])));
    prevLow = sum & mask;
    sum = (v & top) === top ? v : v + prevLow;
    if (i === idx) break;
  }
  const q = sum >> shift;
  const saturated = (p & top) === top;
  return {
    x, y, input: p,
    steps: [
      `p = ${p} = ${bin(p)} (pixel ${idx + 1} in scan order)`,
      saturated ? `The top ${bits} bits are all 1, so the previous pixel's bits are not added: s = ${p}` : `Low ${shift} bits of the previous sum: ${prevLow.toString(2).padStart(shift, '0')} = ${prevLow}`,
      saturated ? `s = ${sum}` : `s = p + ${prevLow} = ${sum} = ${bin(sum)}`,
      `Keep the top ${bits} bits of s: ${bin(sum).slice(0, bits)} = ${q}`,
      `Shown as ${q} × 255/${(1 << bits) - 1} = ${fmt(q * scale)}`,
    ],
    raw: q * scale,
  };
};
