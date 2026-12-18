import { useEffect, useId, useState } from 'react';
import type { Param, ParamValue } from '../methods/types';
import styles from './ParamControl.module.css';

export function ParamControl({ param, value, onChange, disabled = false }: { param: Param; value: ParamValue; onChange(v: ParamValue): void; disabled?: boolean }) {
  const id = useId();
  const help = `${id}-help`;
  return (
    <div className={styles.row}>
      {param.kind === 'grid' ? (
        <GridEditor label={param.label} size={param.gridSize ?? 3} states={param.gridStates ?? 2} value={String(value)} disabled={disabled} describedBy={help} onChange={onChange} />
      ) : param.kind === 'bool' ? (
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

const next2: Record<string, string> = { '0': '1', '1': '0' };
const next3: Record<string, string> = { '1': '0', '0': 'x', x: '1' };
const words: Record<string, string> = { '1': 'object', '0': 'background', x: 'don’t care' };

/** A small grid of cells that cycle through their states when clicked. */
function GridEditor({ label, size, states, value, disabled, describedBy, onChange }: { label: string; size: number; states: 2 | 3; value: string; disabled: boolean; describedBy: string; onChange(v: string): void }) {
  const cells = Array.from({ length: size * size }, (_, i) => value[i] ?? '0');
  const step = states === 3 ? next3 : next2;
  return (
    <div role="group" aria-label={label} aria-describedby={describedBy} className={styles.grid} style={{ gridTemplateColumns: `repeat(${size}, 2.2rem)` }}>
      {cells.map((c, i) => (
        <button
          key={i} type="button" disabled={disabled}
          className={`${styles.cell} ${c === '1' ? styles.on : ''} ${c === 'x' ? styles.dc : ''}`}
          aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}: ${words[c] ?? c}${i === (size * size - 1) / 2 ? ' (origin)' : ''}`}
          onClick={() => onChange(cells.map((v, j) => (j === i ? step[v] ?? '0' : v)).join(''))}
        >
          {c === 'x' ? '×' : c}
        </button>
      ))}
    </div>
  );
}
