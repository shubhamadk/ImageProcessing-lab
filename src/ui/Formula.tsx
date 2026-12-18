import katex from 'katex';
import 'katex/dist/katex.min.css';

/** Renders a TeX string written in this repository (never user input). */
export function Formula({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: true });
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
