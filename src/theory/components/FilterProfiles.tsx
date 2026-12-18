import { useId, useState } from 'react';
import { lowpass } from '../../core/freqfilters';
import styles from './figures.module.css';

/** The three low-pass profiles H(D) on one set of axes, with sliders for the cutoff D₀ and the Butterworth order. */
export function FilterProfiles({ D0 = 10, order = 2 }: { D0?: number; order?: number }) {
  const [d0, setD0] = useState(D0);
  const [n, setN] = useState(order);
  const id = useId();
  const maxD = 3 * D0;
  const W = 300, H = 160;
  const path = (f: (D: number) => number) =>
    Array.from({ length: 241 }, (_, i) => {
      const D = (i / 240) * maxD;
      return `${i === 0 ? 'M' : 'L'}${(D / maxD) * W} ${H - f(D) * H}`;
    }).join(' ');
  const cutoffX = (d0 / maxD) * W;
  return (
    <figure className={styles.figure} style={{ maxWidth: '32rem' }}>
      <svg viewBox="-30 -10 350 200" role="img" aria-label="Low-pass profiles: ideal, Butterworth and Gaussian, as functions of distance from the centre" className={styles.curve}>
        <rect x="0" y="0" width={W} height={H} fill="none" stroke="currentColor" strokeOpacity="0.35" />
        <line x1={cutoffX} y1="0" x2={cutoffX} y2={H} stroke="currentColor" strokeOpacity="0.35" strokeDasharray="4 4" />
        <path d={path((D) => lowpass('ideal', D, d0))} stroke="currentColor" strokeWidth="2" fill="none" />
        <path d={path((D) => lowpass('butterworth', D, d0, n))} stroke="var(--accent)" strokeWidth="2.5" fill="none" />
        <path d={path((D) => lowpass('gaussian', D, d0))} stroke="currentColor" strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" fill="none" />
        <text x="-8" y="6" textAnchor="end" fontSize="10" fill="currentColor">1</text>
        <text x="-8" y={H} textAnchor="end" fontSize="10" fill="currentColor">0</text>
        <text x={W / 2} y={H + 18} textAnchor="middle" fontSize="11" fill="currentColor">D (distance from the centre)</text>
        <text x={cutoffX} y={H + 10} textAnchor="middle" fontSize="10" fill="currentColor">D₀</text>
      </svg>
      <figcaption>Solid black: ideal. Blue: Butterworth. Dotted: Gaussian. The ideal filter is a step; the other two fall smoothly.</figcaption>
      <label className={styles.slider} htmlFor={`${id}-d`}>Cutoff D₀: <strong>{d0}</strong>
        <input id={`${id}-d`} type="range" min={2} max={30} step={1} value={d0} onChange={(e) => setD0(Number(e.target.value))} />
      </label>
      <label className={styles.slider} htmlFor={`${id}-n`}>Butterworth order n: <strong>{n}</strong>
        <input id={`${id}-n`} type="range" min={1} max={10} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} />
      </label>
    </figure>
  );
}
