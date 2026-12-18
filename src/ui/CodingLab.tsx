import { useId, useMemo, useState } from 'react';
import { compression, entropy, huffman, rleBits, rleEncode, type SymbolWeight } from '../core/coding';
import { toBytes } from '../core/display';
import type { GrayImage } from '../core/image';
import { histogram } from '../core/stats';
import styles from './CodingLab.module.css';

const bits = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 0 });
const f = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : '∞');

/** Parse lines such as "a1 0.4" or "a1, 40". Returns the symbols or a message for the user. */
export function parseSymbols(text: string): { symbols: SymbolWeight[] } | { error: string } {
  const symbols: SymbolWeight[] = [];
  const seen = new Set<string>();
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const parts = line.split(/[\s,;:=]+/).filter(Boolean);
    if (parts.length !== 2) return { error: `Line ${i + 1} (“${line}”) should be a symbol and a number, for example “a1 0.4”.` };
    const weight = Number(parts[1]);
    if (!Number.isFinite(weight) || weight < 0) return { error: `Line ${i + 1}: “${parts[1]}” is not a non-negative number.` };
    if (seen.has(parts[0])) return { error: `The symbol “${parts[0]}” appears twice.` };
    seen.add(parts[0]);
    symbols.push({ symbol: parts[0], weight });
  }
  if (symbols.filter((s) => s.weight > 0).length < 2) return { error: 'Enter at least two symbols with a weight above zero.' };
  return { symbols };
}

export function CodingLab({ image }: { image: GrayImage }) {
  const { width, height } = image;
  const levels = useMemo(() => histogram(toBytes(image.data, 'clip')), [image]);
  const n = width * height;

  const imageCode = useMemo(() => {
    const syms: SymbolWeight[] = [];
    levels.forEach((c, k) => c > 0 && syms.push({ symbol: String(k), weight: c }));
    const h = huffman(syms);
    const total = Math.round(h.averageLength * n);
    return { h, syms, ...compression(8 * n, total), codedBits: total };
  }, [levels, n]);

  const [T, setT] = useState(128);
  const rle = useMemo(() => {
    const binary = Uint8Array.from(image.data, (v) => (v >= T ? 1 : 0));
    const countBits = Math.ceil(Math.log2(width + 1));
    const runs = rleEncode(binary, width);
    const coded = rleBits(runs, 1, countBits);
    const rawRuns = rleEncode(Uint8Array.from(image.data, (v) => Math.round(v)), width);
    const rawCoded = rleBits(rawRuns, 8, countBits);
    return { runs: runs.length, countBits, coded, ratio: n / coded, rawRuns: rawRuns.length, rawCoded, rawRatio: (8 * n) / rawCoded };
  }, [image, T, width, n]);

  const [text, setText] = useState('a1 0.4\na2 0.3\na3 0.1\na4 0.1\na5 0.06\na6 0.04');
  const [message, setMessage] = useState('a1 a2 a3 a4 a5 a6');
  const parsed = useMemo(() => parseSymbols(text), [text]);
  const sym = 'symbols' in parsed ? huffman(parsed.symbols) : null;
  const total = 'symbols' in parsed ? parsed.symbols.reduce((a, s) => a + s.weight, 0) : 0;
  const fixed = 'symbols' in parsed ? Math.ceil(Math.log2(parsed.symbols.filter((s) => s.weight > 0).length)) : 0;
  const encoded = sym ? message.trim().split(/\s+/).filter(Boolean).map((t) => sym.codes[t] ?? `⟨${t}?⟩`) : [];
  const ids = [useId(), useId(), useId()];

  return (
    <section aria-labelledby="coding-title" className={styles.root}>
      <h2 id="coding-title">Coding lab</h2>
      <p className={styles.intro}>
        Entropy tells you the fewest bits per symbol that any lossless code can reach on average. Huffman coding gets close to it, and run-length coding
        pays off when the same value repeats. These are computed on your image and on symbol tables you type.
      </p>

      <section className={styles.block} aria-labelledby="c-image">
        <h3 id="c-image">Your image as 8-bit symbols</h3>
        <dl className={styles.stats}>
          <dt>Pixels (M × N)</dt><dd>{bits(n)}</dd>
          <dt>Distinct gray levels used</dt><dd>{imageCode.syms.length}</dd>
          <dt>Entropy H</dt><dd>{f(entropy(Array.from(levels)))} bits per pixel</dd>
          <dt>Average Huffman length L<sub>avg</sub></dt><dd>{f(imageCode.h.averageLength)} bits per pixel</dd>
          <dt>Compression ratio C = 8 / L<sub>avg</sub></dt><dd>{f(imageCode.ratio, 2)} : 1</dd>
          <dt>Relative redundancy R = 1 − 1/C</dt><dd>{f(imageCode.redundancy, 3)}</dd>
          <dt>Coded size</dt><dd>{bits(imageCode.codedBits)} bits, against {bits(8 * n)} bits uncoded</dd>
        </dl>
        <p className={styles.small}>The code table itself must also be stored, which these sizes leave out. Huffman coding treats each pixel on its own, so it cannot use the similarity between neighbouring pixels.</p>
        <details>
          <summary>Most frequent gray levels and their codes</summary>
          <table className={styles.table}>
            <thead><tr><th scope="col">Level</th><th scope="col">Count</th><th scope="col">Probability</th><th scope="col">Code</th><th scope="col">Length</th></tr></thead>
            <tbody>
              {[...imageCode.syms].sort((a, b) => b.weight - a.weight).slice(0, 12).map((s) => (
                <tr key={s.symbol}><th scope="row">{s.symbol}</th><td>{bits(s.weight)}</td><td>{f(s.weight / n, 4)}</td><td className={styles.mono}>{imageCode.h.codes[s.symbol]}</td><td>{imageCode.h.codes[s.symbol].length}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className={styles.block} aria-labelledby="c-rle">
        <h3 id="c-rle">Run-length coding</h3>
        <label className={styles.field} htmlFor={ids[0]}>
          Threshold for the black-and-white version: <strong>{T}</strong>
          <input id={ids[0]} type="range" min={0} max={255} value={T} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <dl className={styles.stats}>
          <dt>Runs in the black-and-white image (row by row)</dt><dd>{bits(rle.runs)}</dd>
          <dt>Bits per run</dt><dd>1 for the value + {rle.countBits} for the count (the longest possible run is one row, {width} pixels)</dd>
          <dt>Coded size</dt><dd>{bits(rle.coded)} bits, against {bits(n)} bits uncoded</dd>
          <dt>Compression ratio</dt><dd>{f(rle.ratio, 2)} : 1 {rle.ratio < 1 && <strong>(the “compressed” data is larger)</strong>}</dd>
          <dt>Run-length coding the 8-bit gray image directly</dt><dd>{bits(rle.rawRuns)} runs, ratio {f(rle.rawRatio, 2)} : 1 {rle.rawRatio < 1 && <strong>(larger than the original)</strong>}</dd>
        </dl>
        <p className={styles.small}>Run-length coding helps on images with long flat runs, such as the binary shapes sample. On a photograph the runs are short and the counts cost more than they save.</p>
      </section>

      <section className={styles.block} aria-labelledby="c-sym">
        <h3 id="c-sym">Huffman coding for a symbol table</h3>
        <p className={styles.small}>Type one symbol and its probability (or count) per line. Use this to check numerical problems.</p>
        <label className={styles.field} htmlFor={ids[1]}>
          Symbols and weights
          <textarea id={ids[1]} rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </label>
        <p role="alert" className={styles.error}>{'error' in parsed ? parsed.error : ''}</p>
        {sym && 'symbols' in parsed && (
          <>
            <h4>Source reductions</h4>
            <p className={styles.small}>Each column lists the weights after sorting, largest first. The two smallest are merged to make the next column; the smaller of the two gets bit 0 and the other bit 1. Equal weights are taken in the order you typed them, and other tie-breaks give different codes of the same average length.</p>
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead><tr>{sym.reductions.map((_, i) => <th key={i} scope="col">Step {i + 1}</th>)}</tr></thead>
                <tbody>
                  {Array.from({ length: sym.reductions[0]?.length ?? 0 }, (_, row) => (
                    <tr key={row}>{sym.reductions.map((col, i) => <td key={i} className={styles.mono}>{col[row] ? `${col[row].label}  ${f(col[row].weight / total, 4)}` : ''}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h4>Codes</h4>
            <table className={styles.table}>
              <thead><tr><th scope="col">Symbol</th><th scope="col">Probability</th><th scope="col">Code</th><th scope="col">Length</th></tr></thead>
              <tbody>
                {parsed.symbols.filter((s) => s.weight > 0).map((s) => (
                  <tr key={s.symbol}><th scope="row">{s.symbol}</th><td>{f(s.weight / total, 4)}</td><td className={styles.mono}>{sym.codes[s.symbol]}</td><td>{sym.codes[s.symbol].length}</td></tr>
                ))}
              </tbody>
            </table>
            <dl className={styles.stats}>
              <dt>Entropy H</dt><dd>{f(sym.entropy)} bits per symbol</dd>
              <dt>Average length L<sub>avg</sub> = Σ p · length</dt><dd>{f(sym.averageLength)} bits per symbol</dd>
              <dt>Efficiency H / L<sub>avg</sub></dt><dd>{f(sym.entropy / sym.averageLength, 4)}</dd>
              <dt>Fixed-length code</dt><dd>{fixed} bits per symbol, so C = {f(fixed / sym.averageLength, 3)} : 1</dd>
            </dl>
            <label className={styles.field} htmlFor={ids[2]}>
              Encode a message (symbols separated by spaces)
              <input id={ids[2]} type="text" value={message} onChange={(e) => setMessage(e.target.value)} spellCheck={false} />
            </label>
            <p className={styles.mono} aria-live="polite">{encoded.join(' ')}{encoded.length > 0 && !encoded.some((c) => c.startsWith('⟨')) ? `  (${encoded.join('').length} bits)` : ''}</p>
          </>
        )}
      </section>
    </section>
  );
}
