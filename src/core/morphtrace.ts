import { fmt, type PixelTrace } from './trace';
import type { Mask } from './morphology';

/** Pixel-inspector arithmetic for erosion and dilation: which element cells land on object pixels. */
export function morphTrace(kind: 'erosion' | 'dilation', src: Float32Array, w: number, h: number, x: number, y: number, B: Mask): PixelTrace {
  const bin = (xx: number, yy: number) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : src[yy * w + xx] >= 128 ? 1 : 0);
  const cx = B.w >> 1, cy = B.h >> 1;
  const rows: number[][] = [];
  for (let j = 0; j < B.h; j++) { const r: number[] = []; for (let i = 0; i < B.w; i++) r.push(bin(x + i - cx, y + j - cy)); rows.push(r); }
  const kernel = Array.from({ length: B.h }, (_, j) => Array.from({ length: B.w }, (_, i) => B.cells[j * B.w + i]));
  const steps: string[] = ['Pixels outside the image count as background (0).'];
  let out = kind === 'erosion' ? 1 : 0;
  let used = 0;
  for (let j = 0; j < B.h; j++)
    for (let i = 0; i < B.w; i++) {
      if (B.cells[j * B.w + i] !== 1) continue;
      used++;
      const dx = i - cx, dy = j - cy;
      // erosion looks at A(z + b); dilation looks at A(z − b)
      const v = kind === 'erosion' ? bin(x + dx, y + dy) : bin(x - dx, y - dy);
      if (kind === 'erosion' && !v) { out = 0; steps.push(`Element cell at offset (${dx}, ${dy}) lies on a background pixel, so the element does not fit: output 0.`); i = B.w; j = B.h; }
      if (kind === 'dilation' && v) { out = 1; steps.push(`Element cell at offset (${dx}, ${dy}) touches an object pixel (looking at (${x - dx}, ${y - dy})): output 1.`); i = B.w; j = B.h; }
    }
  if (kind === 'erosion' && out === 1) steps.push(`All ${used} cells of the element lie on object pixels, so the element fits: output 1.`);
  if (kind === 'dilation' && out === 0) steps.push(`None of the ${used} cells of the element touches an object pixel: output 0.`);
  steps.push(`Output ${out}, drawn as ${out ? 255 : 0}.`);
  void fmt;
  return { x, y, input: src[y * w + x], neighbourhood: rows, kernel, steps, raw: out * 255 };
}
