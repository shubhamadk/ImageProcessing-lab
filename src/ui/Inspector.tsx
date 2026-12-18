import { useEffect, useId, useState } from 'react';
import type { BorderMode, GrayImage } from '../core/image';
import { fmt, type PixelTrace } from '../core/trace';
import { JobCancelled } from '../workers/pool';
import { cancelProcessing, computeTrace } from '../workers/client';
import type { MethodMeta, MethodResult, Params } from '../methods/types';
import { MatrixTable } from './MatrixTable';
import styles from './Inspector.module.css';

interface Props {
  input: GrayImage;
  meta: MethodMeta;
  params: Params;
  border: BorderMode;
  result: MethodResult | null;
  picked: { x: number; y: number } | null;
  onPick(x: number, y: number): void;
}

export function Inspector({ input, meta, params, border, result, picked, onPick }: Props) {
  const [trace, setTrace] = useState<PixelTrace | null | 'none'>(null);
  const xId = useId();
  const yId = useId();
  const width = result?.width ?? input.width;
  const height = result?.height ?? input.height;
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (!picked) {
      setTrace(null);
      return;
    }
    let current = true;
    if (picked.x >= width || picked.y >= height) {
      setTrace('none');
      return;
    }
    computeTrace('inspector', {
      methodId: meta.id, width: input.width, height: input.height, data: input.data.slice(),
      x: picked.x, y: picked.y, params, border, levels: 256,
    })
      .then((t) => current && setTrace(t ?? 'none'))
      .catch((e) => {
        if (current && !(e instanceof JobCancelled)) setTrace('none');
      });
    return () => {
      current = false;
      cancelProcessing('inspector');
    };
    // params is covered by paramsKey
  }, [picked, meta.id, input, paramsKey, border, width, height]); // eslint-disable-line

  const stored = picked && result && picked.x < result.width && picked.y < result.height ? result.image[picked.y * result.width + picked.x] : null;

  return (
    <section className={styles.panel} aria-labelledby="inspector-title">
      <h3 id="inspector-title">Pixel inspector</h3>
      <p className={styles.hint}>Click a pixel in the image, or type its position. The origin (0, 0) is the top-left pixel; x is the column and y is the row.</p>
      <div className={styles.coords}>
        <label htmlFor={xId}>x</label>
        <input id={xId} type="number" min={0} max={width - 1} value={picked?.x ?? ''} placeholder="–" onChange={(e) => e.target.value !== '' && onPick(clamp(Number(e.target.value), width), picked?.y ?? 0)} />
        <label htmlFor={yId}>y</label>
        <input id={yId} type="number" min={0} max={height - 1} value={picked?.y ?? ''} placeholder="–" onChange={(e) => e.target.value !== '' && onPick(picked?.x ?? 0, clamp(Number(e.target.value), height))} />
      </div>

      {picked && trace === 'none' && (
        <p>
          Pixel ({picked.x}, {picked.y}): {stored !== null ? <>value in the result {fmt(Number(stored.toFixed(4)))}.</> : 'outside the image.'} Step-by-step arithmetic is not available for this method.
        </p>
      )}

      {picked && trace && trace !== 'none' && (
        <div>
          <p className={styles.line}>
            Input value at ({trace.x}, {trace.y}): <strong>{fmt(trace.input)}</strong>
            {stored !== null && <> · value in the result: <strong>{fmt(Number(stored.toFixed(4)))}</strong></>}
          </p>
          <div className={styles.tables}>
            {trace.neighbourhood && <MatrixTable rows={trace.neighbourhood} caption="Neighbourhood (centre outlined)" centre />}
            {trace.kernel && <MatrixTable rows={trace.kernel} caption="Kernel" />}
          </div>
          {trace.sorted && (
            <div>
              <p className={styles.small}>Sorted values</p>
              <p className={styles.sorted}>{trace.sorted.map(fmt).join(', ')}</p>
            </div>
          )}
          <h4 className={styles.stepsTitle}>Steps</h4>
          <ol className={styles.steps}>
            {trace.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>
      )}
    </section>
  );
}

const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v)));
