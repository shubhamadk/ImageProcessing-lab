# Image Processing Lab

A browser-only interactive learning tool covering CSC321 Units 1–7. Image processing algorithms are written in TypeScript and execute locally in the browser—nothing is uploaded anywhere.

## Commands

```bash
npm install
npm run dev         # Start Vite dev server
npm run typecheck   # Type-check with tsc --noEmit
npm test            # Run unit tests (Vitest)
npm run test:watch  # Run Vitest in watch mode
npm run test:e2e    # Run Playwright smoke test (run `npx playwright install chromium` once)
npm run build       # Type-check (tsc -b) and build production bundle into dist/
npm run preview     # Preview dist/ locally
```

## Project Layout

- `src/core/` — Pure image processing algorithms organized by unit (`unit1/`–`unit7/`), border handling (`border.ts`), pixel inspection (`inspector.ts`), image metrics (`metrics.ts`), noise generation (`noise.ts`), image/upload helpers (`image.ts`, `upload.ts`), sample metadata (`samples.ts`), and shared types (`types.ts`).
- `src/methods/` — `MethodDefinition` registry with lazy unit loading (`registry.ts`, `units.ts`, `types.ts`, and `unit1/`–`unit7/`).
- `src/workers/` — Web Worker execution (`processor.worker.ts`, `client.ts`, `protocol.ts`).
- `src/state/` — Application state.
- `src/ui/` — Interactive UI components (`BeforeAfterViewer`, `PipelineBuilder`, `PixelInspectorPanel`, `MatrixMode`, `HistogramChart`, `ImageCanvas`, `NoisePlayground`, `SampleUploadBar`, `KatexBlock`, `Layout`, `ThemeToggle`).
- `src/pages/` — App pages (`HomePage`, `LabPage`, `TheoryPage`, `PracticePage`, `AboutPage`).
- `src/theory/` — MDX theory and comparison pages rendered with `remark-math` and `rehype-katex`.
- `public/samples/` — Bundled sample images (`scripts/make-samples.mjs` is preserved from the earlier repo).
- `tests/` — Vitest unit tests (`*.test.ts`), plus preserved `tests/fixtures/` reference data from the earlier implementation.
- `e2e/` — Playwright end-to-end smoke test (`smoke.spec.ts`).

## Adding a Method

1. Add a method module under `src/methods/unitN/` exporting its `MethodDefinition` (using `Uint8ClampedArray`-backed core helpers in `src/core/unitN/`).
2. Export it from that unit's `index.ts` so `src/methods/registry.ts` picks it up.
3. Add Vitest coverage under `tests/` and update `src/core/inspector.ts` if the method uses a custom neighbourhood or multi-kernel trace.

## Deployment

Pushes to `main` (or manual `workflow_dispatch`) run `.github/workflows/deploy.yml`, which executes `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`, then uploads and deploys `dist/` to GitHub Pages. Vite builds with relative asset paths (`base: './'`). In GitHub repository settings, set **Pages → Source** to **GitHub Actions**.
