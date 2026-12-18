import { useEffect, useId, useState } from 'react';
import { methodById } from '../../methods';
import { JobCancelled } from '../../workers/pool';
import { cancelProcessing, processImage } from '../../workers/client';
import { defaultParams, type Params } from '../../methods/types';
import styles from './figures.module.css';

interface Slider {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

/**
 * Plots s against r by running the real method on a ramp 0…255, so the figure always matches the lab.
 * An optional slider changes one setting.
 */
export function TransferCurve({ method, params = {}, slider, caption }: { method: string; params?: Params; slider?: Slider; caption?: string }) {
  const meta = methodById.get(method);
  const [value, setValue] = useState<number>(slider ? Number(params[slider.key] ?? meta?.params.find((p) => p.key === slider.key)?.default ?? 1) : 0);
  const [points, setPoints] = useState<number[] | null>(null);
  const id = useId();
  const merged: Params = { ...(meta ? defaultParams(meta) : {}), ...params, ...(slider ? { [slider.key]: value } : {}) };
  const key = JSON.stringify(merged);

  useEffect(() => {
    let current = true;
    const job = `curve:${id}`;
    processImage(job, { methodId: method, width: 256, height: 1, data: Float32Array.from({ length: 256 }, (_, i) => i), params: merged, border: 'reflect101', levels: 256 })
      .then((r) => current && setPoints(Array.from(r.image, (v) => Math.min(255, Math.max(0, v)))))
      .catch((e) => {
        if (!(e instanceof JobCancelled)) console.error(e);
      });
    return () => {
      current = false;
      cancelProcessing(job);
    };
    // merged is covered by key
  }, [method, key]); // eslint-disable-line

  const path = points ? points.map((v, i) => `${i === 0 ? 'M' : 'L'}${i} ${255 - v}`).join(' ') : '';
  return (
    <figure className={styles.figure}>
      <svg viewBox="-28 -8 292 292" role="img" aria-label={caption ?? `Transfer curve of ${meta?.name ?? method}: output level s against input level r`} className={styles.curve}>
        <rect x="0" y="0" width="255" height="255" fill="none" stroke="currentColor" strokeOpacity="0.35" />
        <path d="M0 255 L255 0" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="4 4" fill="none" />
        <path d={path} stroke="var(--accent)" strokeWidth="2.5" fill="none" />
        <text x="127" y="276" textAnchor="middle" fontSize="12" fill="currentColor">r (input)</text>
        <text x="-14" y="127" textAnchor="middle" fontSize="12" fill="currentColor" transform="rotate(-90 -14 127)">s (output)</text>
        <text x="0" y="268" fontSize="10" fill="currentColor">0</text>
        <text x="236" y="268" fontSize="10" fill="currentColor">255</text>
      </svg>
      {slider && (
        <label className={styles.slider} htmlFor={id}>
          {slider.label}: <strong>{value}</strong>
          <input id={id} type="range" min={slider.min} max={slider.max} step={slider.step} value={value} onChange={(e) => setValue(Number(e.target.value))} />
        </label>
      )}
      <figcaption>{caption ?? 'The dashed line is "no change" (s = r). The solid line is the transformation.'}</figcaption>
    </figure>
  );
}
