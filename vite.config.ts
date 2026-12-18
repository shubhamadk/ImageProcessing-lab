import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

// base './' keeps asset paths relative, so the build works on GitHub Pages under any repository name.
// Hash routing means the document is always index.html, so relative URLs stay valid.
export default defineConfig({
  base: './',
  plugins: [
    { enforce: 'pre', ...mdx({ remarkPlugins: [remarkMath, remarkGfm], rehypePlugins: [rehypeKatex], include: /\.mdx$/ }) },
    react({ include: /\.(mdx|js|jsx|ts|tsx)$/ }),
  ],
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
