import katex from 'katex';
import { useMemo } from 'react';

interface KatexBlockProps {
  readonly latex: string;
  readonly displayMode?: boolean;
}

export function KatexBlock({ latex, displayMode = true }: KatexBlockProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  return (
    <div
      style={{ overflowX: 'auto', padding: '4px 0' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
