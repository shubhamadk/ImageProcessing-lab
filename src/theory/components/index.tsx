import { Link } from 'react-router-dom';
import { methodById } from '../../methods';
import type { Params } from '../../methods/types';
import { Histogram } from '../../ui/Histogram';
import { MatrixTable } from '../../ui/MatrixTable';
import { FilterProfiles } from './FilterProfiles';
import { TransferCurve } from './TransferCurve';
import styles from './figures.module.css';

/** Link to the lab with a method opened at chosen settings, and optionally a sample image. */
export function labLink(method: string | undefined, params: Params = {}, sample?: string, view?: string): string {
  const q = new URLSearchParams(method ? { method } : view ? { view } : {});
  for (const [k, v] of Object.entries(params)) q.set(`p_${k}`, String(v));
  if (sample) q.set('sample', sample);
  return `/lab?${q.toString()}`;
}

export function TryIt({ method, view, params, sample, label }: { method?: string; view?: string; params?: Params; sample?: string; label?: string }) {
  const name = method ? methodById.get(method)?.name ?? method : view === 'coding' ? 'the coding lab' : 'the noise playground';
  return (
    <p>
      <Link className="btn btn-primary" style={{ textDecoration: 'none', display: 'inline-block' }} to={labLink(method, params, sample, view)}>
        {label ?? (method ? `Open ${name} in the lab` : `Open ${name}`)}
      </Link>
    </p>
  );
}

export function Matrix({ rows, caption, centre }: { rows: number[][]; caption?: string; centre?: boolean }) {
  return <MatrixTable rows={rows} caption={caption} centre={centre} />;
}

export function Kernel({ rows, caption }: { rows: number[][]; caption?: string }) {
  return <MatrixTable rows={rows} caption={caption} />;
}

export function HistogramBars({ counts, title }: { counts: number[]; title: string }) {
  return <div style={{ maxWidth: '26rem' }}><Histogram counts={Uint32Array.from(counts)} title={title} /></div>;
}

export function BitStrip({ value, bits = 8 }: { value: number; bits?: number }) {
  return (
    <div className={styles.bits} role="img" aria-label={`${value} in binary: ${value.toString(2).padStart(bits, '0')}`}>
      {Array.from({ length: bits }, (_, i) => bits - 1 - i).map((k) => {
        const on = ((value >> k) & 1) === 1;
        return <div key={k} className={`${styles.bit} ${on ? styles.on : ''}`}><span>bit {k}</span>{on ? 1 : 0}</div>;
      })}
    </div>
  );
}

export const mdxComponents = { TransferCurve, FilterProfiles, TryIt, Matrix, Kernel, HistogramBars, BitStrip };
