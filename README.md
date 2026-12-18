# Image Processing Lab

A browser-only learning tool for an image processing course. Algorithms are written by hand in TypeScript; nothing is uploaded anywhere.

```
npm install
npm run dev        # development server
npm test           # unit tests (Vitest)
npm run build      # type check + production build into dist/
npm run e2e        # Playwright (run `npx playwright install chromium` once)
npm run samples    # regenerate the sample images
```

## Adding a method

Add one file to `src/methods/unitN/` that exports `meta` (see `src/methods/types.ts`) and `run`, plus a test file beside it. The lab,
the method list and the registry test pick it up automatically. If its family is new, add a label in `src/methods/families.ts`.

## Layout

`core/` pure algorithms (filters, histograms, noise, SSIM, …) · `methods/` registry · `workers/` pool and worker · `ui/` components · `pages/` routes · `theory/` MDX pages (`npm run theory` is not needed; the pages in `src/theory/` are plain MDX files) and `tests/fixtures/` reference outputs from NumPy, OpenCV and SciPy (`python3 tests/fixtures/make_fixtures.py`)

Deployment: pushes to `main` run the tests, build, and publish `dist/` to GitHub Pages. The build uses relative paths and hash routing,
so it works under any repository name. In the repository settings, set Pages → Source to "GitHub Actions".
