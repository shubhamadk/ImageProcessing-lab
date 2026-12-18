import { useEffect, useMemo, useState } from 'react';
import { toBytes } from '../core/display';
import type { BorderMode, GrayImage } from '../core/image';
import { methods, methodById } from '../methods';
import { defaultParams, type MethodMeta, type Params, type ParamValue } from '../methods/types';
import { useProcess } from '../hooks/useProcess';
import { JobCancelled } from '../workers/pool';
import { cancelProcessing, computeMetrics } from '../workers/client';
import type { MetricsResponse } from '../workers/protocol';
import { ImageCanvas } from './ImageCanvas';
import { ParamControl } from './ParamControl';
import styles from './NoisePlayground.module.css';

const noiseMethods = methods.filter((m) => m.family === 'noise');
const filterMethods = methods.filter((m) => m.restoration);
const sizes = [3, 5, 7];

/** Window size for a filter: its integer size setting, or the nearest of the weighted-mean kernels. */
function filterParams(meta: MethodMeta, size: number): Params {
  const p = defaultParams(meta);
  const sizeParam = meta.params.find((q) => q.key === 'size');
  if (sizeParam?.kind === 'int') p.size = size;
  if (sizeParam?.kind === 'select') p.size = size >= 5 ? '5' : '3';
  return p;
}

const bytesOf = (a: Float32Array) => Float32Array.from(toBytes(a, 'clip'));

function useMetrics(key: string, clean: GrayImage, test: Float32Array | null): MetricsResponse | null {
  const [m, setM] = useState<MetricsResponse | null>(null);
  useEffect(() => {
    setM(null);
    if (!test) return;
    let current = true;
    computeMetrics(key, { width: clean.width, height: clean.height, reference: bytesOf(clean.data), test: bytesOf(test) })
      .then((r) => current && setM(r))
      .catch((e) => {
        if (!(e instanceof JobCancelled)) console.error(e);
      });
    return () => {
      current = false;
      cancelProcessing(key);
    };
  }, [key, clean, test]);
  return m;
}

const fmtDb = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '∞');

function Metrics({ m }: { m: MetricsResponse | null }) {
  if (!m) return <p className={styles.metrics}>Measuring…</p>;
  return (
    <dl className={styles.metrics}>
      <dt>MSE</dt><dd>{m.mse.toFixed(1)}</dd>
      <dt>PSNR</dt><dd>{fmtDb(m.psnr)} dB</dd>
      <dt>SSIM</dt><dd>{m.ssim.toFixed(3)}</dd>
    </dl>
  );
}

function FilterCard({ meta, noisy, clean, size, border, onPsnr }: { meta: MethodMeta; noisy: GrayImage; clean: GrayImage; size: number; border: BorderMode; onPsnr(id: string, psnr: number | null): void }) {
  const params = useMemo(() => filterParams(meta, size), [meta, size]);
  const { result, running, error } = useProcess(`pg:f:${meta.id}`, noisy, meta, params, border);
  const m = useMetrics(`pg:m:${meta.id}`, clean, result?.image ?? null);
  useEffect(() => {
    onPsnr(meta.id, m ? m.psnr : null);
    return () => onPsnr(meta.id, null);
    // eslint-disable-next-line
  }, [m]);
  return (
    <li className={styles.card}>
      <h4>{meta.name}</h4>
      {result ? <ImageCanvas data={result.image} width={result.width} height={result.height} display={result.display} label={`${meta.name} applied to the noisy image`} zoom="fit" /> : <p className={styles.wait}>{error ?? (running ? 'Processing…' : '')}</p>}
      <Metrics m={m} />
    </li>
  );
}

export function NoisePlayground({ clean, border }: { clean: GrayImage; border: BorderMode }) {
  const [noiseId, setNoiseId] = useState(noiseMethods[0].id);
  const noiseMeta = methodById.get(noiseId)!;
  const [edited, setEdited] = useState<{ id: string; values: Params } | null>(null);
  const noiseParams = edited?.id === noiseId ? edited.values : defaultParams(noiseMeta);
  const [selected, setSelected] = useState<string[]>(['mean-filter', 'median-filter', 'gaussian-filter']);
  const [size, setSize] = useState(3);
  const [psnrs, setPsnrs] = useState<Record<string, number | null>>({});

  const { result: noisy, running, error } = useProcess('pg:noise', clean, noiseMeta, noiseParams, border);
  const noisyImage: GrayImage | null = useMemo(() => (noisy ? { width: noisy.width, height: noisy.height, data: noisy.image } : null), [noisy]);
  const baseline = useMetrics('pg:m:noisy', clean, noisy?.image ?? null);

  const best = useMemo(() => {
    const entries = Object.entries(psnrs).filter((e): e is [string, number] => e[1] !== null && selected.includes(e[0]));
    return entries.length ? entries.reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
  }, [psnrs, selected]);

  return (
    <section aria-labelledby="pg-title" className={styles.root}>
      <h2 id="pg-title">Noise playground</h2>
      <p className={styles.intro}>
        Add noise to your image, then compare restoration filters on the same noisy picture. The numbers compare each result with your original image, so
        they are shown here because a clean reference exists. Lower MSE, higher PSNR and higher SSIM mean closer to the original.
      </p>

      <div className={styles.controls}>
        <fieldset>
          <legend>Noise</legend>
          <label className={styles.field}>
            Model
            <select value={noiseId} onChange={(e) => setNoiseId(e.target.value)}>
              {noiseMethods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          {noiseMeta.params.map((p) => (
            <ParamControl key={p.key} param={p} value={noiseParams[p.key] ?? p.default}
              onChange={(v: ParamValue) => setEdited({ id: noiseId, values: { ...noiseParams, [p.key]: v } })} />
          ))}
        </fieldset>
        <fieldset>
          <legend>Filters to compare</legend>
          {filterMethods.map((m) => (
            <label key={m.id} className={styles.check}>
              <input type="checkbox" checked={selected.includes(m.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, m.id] : s.filter((x) => x !== m.id)))} />
              {m.name}
            </label>
          ))}
          <label className={styles.field}>
            Window size
            <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
              {sizes.map((s) => <option key={s} value={s}>{s} × {s}</option>)}
            </select>
          </label>
          <p className={styles.small}>The weighted mean offers 3 × 3 and 5 × 5 only, so 7 × 7 uses 5 × 5. Other settings are the defaults. The inverse and Wiener filters assume a Gaussian blur of σ = 2, so they only make sense with the blur-and-noise model at its default blur. The contraharmonic filter uses Q = 1.5, which removes pepper noise.</p>
        </fieldset>
      </div>

      <ul className={styles.grid}>
        <li className={styles.card}>
          <h4>Original (reference)</h4>
          <ImageCanvas data={clean.data} width={clean.width} height={clean.height} label="Original image, the reference" zoom="fit" />
          <p className={styles.small}>Everything below is measured against this image.</p>
        </li>
        <li className={styles.card}>
          <h4>Noisy</h4>
          {noisy ? <ImageCanvas data={noisy.image} width={noisy.width} height={noisy.height} label="Original with noise added" zoom="fit" /> : <p className={styles.wait}>{error ?? (running ? 'Processing…' : '')}</p>}
          <Metrics m={baseline} />
        </li>
        {noisyImage && selected.map((id) => (
          <FilterCard key={id} meta={methodById.get(id)!} noisy={noisyImage} clean={clean} size={size} border={border} onPsnr={(i, v) => setPsnrs((p) => (p[i] === v ? p : { ...p, [i]: v }))} />
        ))}
      </ul>
      <p role="status" aria-live="polite" className={styles.best}>
        {best ? `Highest PSNR among the selected filters: ${methodById.get(best)!.name}.` : ''}
      </p>
    </section>
  );
}
