import { useEffect, useId, useState } from 'react';
import type { Param, ParamValue } from '../methods/types';
import styles from './ParamControl.module.css';

export function ParamControl({ param, value, onChange, disabled = false }: { param: Param; value: ParamValue; onChange(v: ParamValue): void; disabled?: boolean }) {
  const id = useId();
  const help = `${id}-help`;
  return (
    <div className={styles.row}>
      {param.kind === 'bool' ? (
        <label className={styles.check}>
          <input type="checkbox" disabled={disabled} checked={Boolean(value)} aria-describedby={help} onChange={(e) => onChange(e.target.checked)} />
          {param.label}
        </label>
      ) : (
        <>
          <label htmlFor={id} className={styles.label}>{param.label}</label>
          {param.kind === 'select' ? (
            <select id={id} disabled={disabled} value={String(value)} aria-describedby={help} onChange={(e) => onChange(e.target.value)}>
              {param.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <div className={styles.pair}>
              <input type="range" id={id} disabled={disabled} min={param.min} max={param.max} step={param.step ?? (param.kind === 'int' ? 1 : 0.01)} value={Number(value)} aria-describedby={help} onChange={(e) => onChange(Number(e.target.value))} />
              <NumberField label={`${param.label}, exact value`} disabled={disabled} min={param.min} max={param.max} step={param.step ?? (param.kind === 'int' ? 1 : 0.01)} value={Number(value)} onCommit={onChange} />
            </div>
          )}
        </>
      )}
      <p id={help} className={styles.help}>{param.explain}</p>
    </div>
  );
}

/**
 * A number box you can clear and retype. The text is kept locally while typing; a valid number inside the range is applied
 * at once, and anything else is corrected to the nearest allowed value when the box loses focus.
 */
function NumberField({ label, value, min, max, step, disabled, onCommit }: { label: string; value: number; min?: number; max?: number; step: number; disabled: boolean; onCommit(v: number): void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;
  return (
    <input
      type="number" aria-label={label} disabled={disabled} min={min} max={max} step={step} value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isFinite(n) && n >= lo && n <= hi) onCommit(n);
      }}
      onBlur={() => {
        const n = Number(text);
        const fixed = text === '' || !Number.isFinite(n) ? value : Math.min(hi, Math.max(lo, n));
        setText(String(fixed));
        if (fixed !== value) onCommit(fixed);
      }}
    />
  );
}
