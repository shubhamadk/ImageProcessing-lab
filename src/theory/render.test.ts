// Compiles every MDX page and renders it to HTML, so a broken page fails the tests instead of the browser.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { mdxComponents } from './components';
import { theoryEntries } from './index';
import { loadTheoryPage } from './loader';

describe('theory pages render', () => {
  for (const e of theoryEntries) {
    it(e.id, async () => {
      const { default: Content } = await loadTheoryPage(e.id);
      const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Content, { components: mdxComponents })));
      expect(html).toContain('<h1>');
      // the log page legitimately says "ln 0 is undefined", so only look for leaked values
      expect(html).not.toMatch(/NaN|\[object|>undefined</);
      if (e.kind === 'topic') expect(html).toContain('katex'); // formulas were typeset at build time
    });
  }
});
