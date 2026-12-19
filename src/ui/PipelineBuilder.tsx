import { useEffect, useState } from 'react';
import type { BorderMode, ColorMode } from '../core/types.ts';
import { getDefaultParams, loadUnitMethods } from '../methods/registry.ts';
import type { MethodDefinition, ParamValue, UnitId } from '../methods/types.ts';
import { ImageCanvas } from './ImageCanvas.tsx';
import styles from './PipelineBuilder.module.css';

export interface PipelineStep {
  readonly key: string;
  readonly unit: UnitId;
  readonly methodId: string;
  readonly params: Record<string, ParamValue>;
}

interface PipelineBuilderProps {
  readonly inputGray: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly borderMode: BorderMode;
  readonly colorMode: ColorMode;
  readonly steps: PipelineStep[];
  readonly onChangeSteps: (next: PipelineStep[]) => void;
}

const PRESETS: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly steps: ReadonlyArray<Omit<PipelineStep, 'key'>>;
}> = [
  {
    id: 'denoise-thresh-open',
    label: 'Denoise → Otsu → Opening',
    steps: [
      { unit: 2, methodId: 'median-filter', params: { size: '3' } },
      { unit: 6, methodId: 'seg-otsu', params: {} },
      { unit: 5, methodId: 'morph-opening', params: { binarizeMode: 'manual', threshold: 128, invert: false, seShape: 'square', seSize: '3' } },
    ],
  },
  {
    id: 'eq-unsharp',
    label: 'Histogram Eq → Unsharp mask',
    steps: [
      { unit: 2, methodId: 'histogram-equalization', params: {} },
      { unit: 2, methodId: 'unsharp-masking', params: { sigma: 1.2, amount: 1.2 } },
    ],
  },
  {
    id: 'smooth-canny',
    label: 'Gaussian → Canny edges',
    steps: [
      { unit: 2, methodId: 'gaussian-filter', params: { size: '5', sigma: 1.0 } },
      { unit: 6, methodId: 'seg-canny', params: { sigma: 1.2, lowThreshold: 40, highThreshold: 100 } },
    ],
  },
];

let nextKeyId = 1;
function makeKey(): string {
  return `step-${nextKeyId++}`;
}

export function PipelineBuilder({
  inputGray,
  width,
  height,
  borderMode,
  colorMode,
  steps,
  onChangeSteps,
}: PipelineBuilderProps) {
  const [catalog, setCatalog] = useState<MethodDefinition[]>([]);
  const [selectedAdd, setSelectedAdd] = useState('2:median-filter');
  const [intermediates, setIntermediates] = useState<
    Array<{ key: string; name: string; output: Uint8ClampedArray; width: number; height: number; channels: 1 | 4; durationMs: number }>
  >([]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(([1, 2, 3, 4, 5, 6, 7] as UnitId[]).map((u) => loadUnitMethods(u))).then((lists) => {
      if (cancelled) return;
      setCatalog(lists.flat());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (catalog.length === 0) return;
    const out: typeof intermediates = [];
    let current = new Uint8ClampedArray(inputGray);
    let curW = width;
    let curH = height;

    for (const step of steps) {
      const def = catalog.find((m) => m.unit === step.unit && m.id === step.methodId);
      if (!def) continue;
      const t0 = performance.now();
      const mergedParams = { ...getDefaultParams(def), ...step.params };
      const res = def.process(current, curW, curH, 1, mergedParams, {
        borderMode,
        colorMode,
      });
      const dt = Math.round(performance.now() - t0);
      out.push({
        key: step.key,
        name: def.name,
        output: res.output,
        width: res.width,
        height: res.height,
        channels: res.channels,
        durationMs: dt,
      });
      current = new Uint8ClampedArray(res.output);
      curW = res.width;
      curH = res.height;
    }

    setIntermediates(out);
  }, [catalog, steps, inputGray, width, height, borderMode, colorMode]);

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    onChangeSteps(copy);
  };

  const handleAdd = () => {
    const [uStr, mId] = selectedAdd.split(':');
    const unit = Number(uStr) as UnitId;
    if (!mId) return;
    const def = catalog.find((m) => m.unit === unit && m.id === mId);
    onChangeSteps([
      ...steps,
      { key: makeKey(), unit, methodId: mId, params: def ? getDefaultParams(def) : {} },
    ]);
  };

  return (
    <div className={styles.container}>
      <section className={styles.controlsCard}>
        <div className={styles.row}>
          <strong style={{ fontSize: '14px' }}>Example pipelines:</strong>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeSteps(p.steps.map((s) => ({ ...s, key: makeKey() })))}
              className={styles.presetBtn}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className={styles.row}>
          <select
            aria-label="Choose method to append"
            value={selectedAdd}
            onChange={(e) => setSelectedAdd(e.target.value)}
            className={styles.select}
          >
            {catalog.map((m) => (
              <option key={`${m.unit}:${m.id}`} value={`${m.unit}:${m.id}`}>
                Unit {m.unit}: {m.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleAdd} className={styles.primaryBtn}>
            Add step
          </button>
          {steps.length > 0 ? (
            <button type="button" onClick={() => onChangeSteps([])} className={styles.ghostBtn}>
              Clear pipeline
            </button>
          ) : null}
        </div>
      </section>

      <div className={styles.grid}>
        <div className={styles.stepCard}>
          <strong style={{ fontSize: '13px' }}>0. Input image</strong>
          <ImageCanvas data={inputGray} width={width} height={height} channels={1} alt="Pipeline input image" />
        </div>

        {intermediates.map((item, idx) => (
          <div key={item.key} className={styles.stepCard}>
            <div className={styles.stepHeader}>
              <strong style={{ fontSize: '13px' }}>
                {idx + 1}. {item.name}
              </strong>
              <span className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {item.durationMs} ms
              </span>
            </div>
            <ImageCanvas
              data={item.output}
              width={item.width}
              height={item.height}
              channels={item.channels}
              alt={`Step ${idx + 1}: ${item.name}`}
            />
            <div className={styles.stepActions}>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className={styles.stepBtn}
              >
                ← Move up
              </button>
              <button
                type="button"
                disabled={idx === steps.length - 1}
                onClick={() => move(idx, 1)}
                className={styles.stepBtn}
              >
                Move down →
              </button>
              <button
                type="button"
                onClick={() => onChangeSteps(steps.filter((s) => s.key !== item.key))}
                className={`${styles.stepBtn} ${styles.removeBtn}`}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
