import { useMemo } from 'react';
import { computeHistogram256 } from '../core/image.ts';
import { computeImageStats } from '../core/metrics.ts';

interface HistogramChartProps {
  readonly data: ArrayLike<number>;
  readonly title: string;
}

export function HistogramChart({ data, title }: HistogramChartProps) {
  const { bins, maxBin, stats } = useMemo(() => {
    const h = computeHistogram256(data);
    let m = 1;
    for (let i = 0; i < 256; i++) {
      const v = h[i] ?? 0;
      if (v > m) m = v;
    }
    return {
      bins: h,
      maxBin: m,
      stats: computeImageStats(data),
    };
  }, [data]);

  const width = 256;
  const height = 84;

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '10px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          marginBottom: '6px',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <strong style={{ fontSize: '13px' }}>{title}</strong>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--text-muted)' }}>
          mean {stats.mean.toFixed(1)} · sd {stats.stdDev.toFixed(1)} · [{Math.round(stats.min)},{' '}
          {Math.round(stats.max)}]
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="88"
        role="img"
        aria-label={`${title}: mean ${stats.mean.toFixed(1)}, standard deviation ${stats.stdDev.toFixed(1)}`}
        style={{ display: 'block', background: 'var(--surface-subtle)', borderRadius: '2px' }}
      >
        {Array.from({ length: 256 }, (_, i) => {
          const count = bins[i] ?? 0;
          if (count === 0) return null;
          const barH = Math.max(1, (count / maxBin) * (height - 6));
          return (
            <rect
              key={i}
              x={i}
              y={height - barH}
              width={1}
              height={barH}
              fill="var(--accent)"
            />
          );
        })}
      </svg>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          color: 'var(--text-muted)',
          marginTop: '3px',
        }}
      >
        <span>0</span>
        <span>64</span>
        <span>128</span>
        <span>192</span>
        <span>255</span>
      </div>
    </div>
  );
}
