import { histogramStats } from '../core/stats';
import styles from './Histogram.module.css';

export function Histogram({ counts, title }: { counts: Uint32Array; title: string }) {
  let peak = 0;
  for (const c of counts) if (c > peak) peak = c;
  const H = 80;
  let d = '';
  if (peak > 0) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] > 0) d += `M${i} ${H}V${(H - (counts[i] / peak) * H).toFixed(1)}h1V${H}Z`;
    }
  }
  const { mean, std } = histogramStats(counts);
  const summary = `mean ${mean.toFixed(1)}, standard deviation ${std.toFixed(1)}`;
  return (
    <figure className={styles.figure}>
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${counts.length} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${title}: ${summary}`} className={styles.svg}>
        <path d={d} fill="currentColor" shapeRendering="crispEdges" />
      </svg>
      <div className={styles.axis} aria-hidden="true"><span>0</span><span>{Math.round((counts.length - 1) / 2)}</span><span>{counts.length - 1}</span></div>
      <div className={styles.stats}>{summary}</div>
    </figure>
  );
}
