// Generates the sample images procedurally, so they have no third-party licence.
// Run: npm run samples   (writes public/samples/*.png and src/data/samples.json)
import fs from 'node:fs';
import { PNG } from 'pngjs';

const W = 512, H = 384;

function hash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, seed, oct) {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { v += a * noise(x * f, y * f, seed + o); n += a; a *= 0.5; f *= 2; }
  return v / n;
}
const inDisc = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;

/** A smooth scene with a few soft regions, values in 0..1. */
function scene(x, y) {
  let v = 0.25 + 0.45 * fbm(x / 140, y / 140, 3, 3) + 0.2 * (x / W);
  if (inDisc(x, y, 150, 150, 70)) v = 0.85 - 0.25 * fbm(x / 30, y / 30, 9, 2);
  if (inRect(x, y, 300, 80, 440, 230)) v = 0.2 + 0.1 * fbm(x / 40, y / 40, 5, 2);
  if (inDisc(x, y, 330, 290, 50)) v = 0.65;
  return Math.min(1, Math.max(0, v));
}

const samples = [
  { id: 'low-contrast', title: 'Low contrast scene', tags: 'contrast, histogram',
    note: 'Soft shapes squeezed into gray levels 105–150. Try contrast stretching and histogram equalization.',
    f: (x, y) => 105 + 45 * scene(x, y) },
  { id: 'dark', title: 'Dark scene', tags: 'gamma, log',
    note: 'Most pixels sit below level 90. Try gamma below 1 or the log transform.',
    f: (x, y) => 90 * scene(x, y) ** 2.2 },
  { id: 'bright', title: 'Bright scene', tags: 'gamma',
    note: 'Most pixels sit above level 170. Try gamma above 1.',
    f: (x, y) => 255 - 85 * (1 - scene(x, y)) ** 2 },
  { id: 'fine-texture', title: 'Fine texture', tags: 'smoothing, sharpening',
    note: 'Multi-octave value noise with detail at every scale. Smoothing removes it quickly.',
    f: (x, y) => 40 + 175 * fbm(x / 6, y / 6, 21, 4) },
  { id: 'strong-edges', title: 'Strong edges', tags: 'edges, gradients',
    note: 'Rectangles, a disc, a triangle and stripes with sharp edges at several angles.',
    f: (x, y) => {
      if (inDisc(x, y, 130, 130, 80)) return 230;
      if (inRect(x, y, 260, 40, 470, 160)) return 60;
      if (y > 220 && (Math.floor(x / 16) % 2 === 0)) return 200;
      const tri = x > 300 && y > 190 && y < 350 && (x - 300) < (y - 190) * 0.9 ? 140 : null;
      return tri ?? 100;
    } },
  { id: 'document', title: 'Document-like page', tags: 'thresholding',
    note: 'Dark blocks stand in for lines of text on paper with uneven lighting. Global thresholds struggle; adaptive ones do not.',
    f: (x, y) => {
      const light = 200 + 45 * (1 - x / W) * (1 - 0.5 * y / H) - 25 * (y / H);
      const margin = 40, lineH = 22;
      const row = Math.floor((y - margin) / lineH);
      if (x >= margin && x < W - margin && y >= margin && y < H - margin && (y - margin) % lineH >= 5 && (y - margin) % lineH < 15) {
        const word = Math.floor((x - margin) / 9);
        if (hash(word, row, 77) > 0.18 && (x - margin) % 9 < 7) return light - 150;
      }
      return light;
    } },
  { id: 'binary-shapes', title: 'Binary shapes', tags: 'morphology, components',
    note: 'Black and white only: blobs, a ring, bars, touching discs and small specks. Made for morphology and connected components.',
    f: (x, y) => {
      const specks = hash(Math.floor(x / 2), Math.floor(y / 2), 5) > 0.992;
      const shape =
        inDisc(x, y, 90, 90, 50) || (inDisc(x, y, 230, 90, 55) && !inDisc(x, y, 230, 90, 28)) ||
        inRect(x, y, 330, 50, 470, 70) || inRect(x, y, 330, 90, 350, 140) ||
        inDisc(x, y, 120, 270, 45) || inDisc(x, y, 175, 270, 45) ||
        (inRect(x, y, 290, 220, 460, 330) && !inRect(x, y, 330, 250, 350, 270) && !inRect(x, y, 380, 280, 420, 300)) ||
        inRect(x, y, 30, 340, 250, 346);
      return shape !== specks ? 255 : 0;
    } },
  { id: 'periodic-noise', title: 'Periodic noise', tags: 'frequency, notch',
    note: 'The soft scene plus two sine waves. The spectrum shows them as bright spikes.',
    f: (x, y) => 40 + 175 * scene(x, y) * 0.8 + 28 * Math.sin(2 * Math.PI * (x * 0.09 + y * 0.03)) + 18 * Math.sin(2 * Math.PI * (x * 0.02 + y * 0.12)) },
];

fs.mkdirSync('public/samples', { recursive: true });
fs.mkdirSync('src/data', { recursive: true });
const meta = [];
for (const s of samples) {
  const png = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = Math.max(0, Math.min(255, Math.round(s.f(x, y))));
    const i = (y * W + x) * 4;
    png.data[i] = png.data[i + 1] = png.data[i + 2] = v; png.data[i + 3] = 255;
  }
  fs.writeFileSync(`public/samples/${s.id}.png`, PNG.sync.write(png));
  meta.push({ id: s.id, file: `${s.id}.png`, title: s.title, description: s.note, tags: s.tags,
    width: W, height: H, source: 'Generated by scripts/make-samples.mjs', licence: 'CC0 1.0 (public domain dedication)' });
}
fs.writeFileSync('src/data/samples.json', JSON.stringify(meta, null, 2) + '\n');
console.log(`Wrote ${meta.length} samples`);
