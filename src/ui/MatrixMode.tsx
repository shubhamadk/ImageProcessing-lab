import { useMemo, useState } from 'react';
import { histogramEqualization } from '../core/unit2/histogram.ts';
import { negativeTransform } from '../core/unit2/intensity.ts';
import {
  applyLaplacian,
  applyOrderFilter,
  applySpatialKernel,
  buildBoxKernel,
} from '../core/unit2/spatial.ts';
import {
  binaryDilate,
  binaryErode,
  buildStructuringElement,
  thresholdToBinary01,
} from '../core/unit5/morphology.ts';
import { computeOtsuThreshold } from '../core/unit6/segmentation.ts';
import type { BorderMode } from '../core/types.ts';

interface MatrixModeProps {
  readonly borderMode: BorderMode;
}

const DEFAULT_MATRIX = `10 10 10 10 10
10 50 50 50 10
10 50 200 50 10
10 50 50 50 10
10 10 10 10 10`;

type MatrixOpId =
  | 'mean-3'
  | 'median-3'
  | 'laplacian-4'
  | 'negative'
  | 'hist-eq'
  | 'otsu'
  | 'erode-3'
  | 'dilate-3';

function parseMatrix(text: string): { width: number; height: number; data: number[] } | { error: string } {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rows.length === 0 || rows.length > 16) {
    return { error: 'Enter between 1 and 16 rows.' };
  }
  const parsed: number[][] = [];
  for (const r of rows) {
    const tokens = r.split(/[\s,;]+/).map(Number);
    if (tokens.some((n) => !Number.isFinite(n))) {
      return { error: 'All matrix entries must be valid numbers.' };
    }
    parsed.push(tokens);
  }
  const width = parsed[0]!.length;
  if (width === 0 || width > 16) {
    return { error: 'Matrix width must be between 1 and 16 columns.' };
  }
  if (parsed.some((r) => r.length !== width)) {
    return { error: 'Every row must have the same number of columns.' };
  }
  return {
    width,
    height: parsed.length,
    data: parsed.flat().map((v) => Math.max(0, Math.min(255, Math.round(v)))),
  };
}

export function MatrixMode({ borderMode }: MatrixModeProps) {
  const [text, setText] = useState(DEFAULT_MATRIX);
  const [op, setOp] = useState<MatrixOpId>('mean-3');
  const [threshold, setThreshold] = useState(100);

  const parsed = useMemo(() => parseMatrix(text), [text]);

  const result = useMemo(() => {
    if ('error' in parsed) return null;
    const { width, height, data } = parsed;
    const plane = Float64Array.from(data);

    switch (op) {
      case 'mean-3':
        return {
          label: 'Mean 3×3 filter',
          values: Array.from(
            applySpatialKernel(plane, width, height, buildBoxKernel(3), borderMode, 'correlation'),
          ),
        };
      case 'median-3':
        return {
          label: 'Median 3×3 filter',
          values: Array.from(applyOrderFilter(plane, width, height, 3, borderMode, 'median')),
        };
      case 'laplacian-4':
        return {
          label: '4-neighbour Laplacian response',
          values: Array.from(
            applyLaplacian(plane, width, height, '4-neighbor', 'response-abs', borderMode),
          ),
        };
      case 'negative':
        return {
          label: 'Digital negative (255 - r)',
          values: Array.from(negativeTransform(plane)),
        };
      case 'hist-eq':
        return {
          label: 'Histogram equalization (8-bit)',
          values: Array.from(histogramEqualization(plane).raw),
        };
      case 'otsu': {
        const o = computeOtsuThreshold(plane);
        return {
          label: `Otsu threshold (T* = ${o.threshold}, η = ${o.separabilityEta.toFixed(3)})`,
          values: Array.from(o.binary),
        };
      }
      case 'erode-3': {
        const bin = thresholdToBinary01(plane, threshold, false);
        const er = binaryErode(bin, width, height, buildStructuringElement('square', 3));
        return {
          label: `Binary erosion (T = ${threshold})`,
          values: Array.from(er).map((v) => v * 255),
        };
      }
      case 'dilate-3': {
        const bin = thresholdToBinary01(plane, threshold, false);
        const di = binaryDilate(bin, width, height, buildStructuringElement('square', 3));
        return {
          label: `Binary dilation (T = ${threshold})`,
          values: Array.from(di).map((v) => v * 255),
        };
      }
    }
  }, [parsed, op, borderMode, threshold]);

  const fillRandom = (n: number) => {
    const lines: string[] = [];
    for (let y = 0; y < n; y++) {
      const row: number[] = [];
      for (let x = 0; x < n; x++) {
        row.push(Math.floor(Math.random() * 256));
      }
      lines.push(row.join(' '));
    }
    setText(lines.join('\n'));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <strong style={{ fontSize: '14px' }}>Matrix mode (up to 16 × 16)</strong>
          <button type="button" onClick={() => setText(DEFAULT_MATRIX)} style={{ fontSize: '12px', padding: '4px 8px', cursor: 'pointer' }}>
            5×5 impulse
          </button>
          <button type="button" onClick={() => fillRandom(4)} style={{ fontSize: '12px', padding: '4px 8px', cursor: 'pointer' }}>
            Random 4×4
          </button>
          <button type="button" onClick={() => fillRandom(6)} style={{ fontSize: '12px', padding: '4px 8px', cursor: 'pointer' }}>
            Random 6×6
          </button>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
          <span>Input intensities (0–255, space/comma separated rows)</span>
          <textarea
            className="mono"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: 'var(--surface-subtle)',
              color: 'var(--text)',
              fontSize: '13px',
            }}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Operation:</span>
            <select
              value={op}
              onChange={(e) => setOp(e.target.value as MatrixOpId)}
              style={{
                padding: '6px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
              }}
            >
              <option value="mean-3">Mean 3×3 filter</option>
              <option value="median-3">Median 3×3 filter</option>
              <option value="laplacian-4">Laplacian 4-neighbour</option>
              <option value="negative">Digital negative</option>
              <option value="hist-eq">Histogram equalization</option>
              <option value="otsu">Otsu thresholding</option>
              <option value="erode-3">Binary erosion 3×3</option>
              <option value="dilate-3">Binary dilation 3×3</option>
            </select>
          </label>
          {(op === 'erode-3' || op === 'dilate-3') ? (
            <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Binary T:</span>
              <input
                type="number"
                min={0}
                max={255}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                style={{ width: '68px', padding: '4px 6px' }}
              />
            </label>
          ) : null}
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Border mode: <code className="mono">{borderMode}</code>
          </span>
        </div>

        {'error' in parsed ? (
          <p role="alert" style={{ color: '#9e2a2b', margin: 0, fontSize: '13px' }}>
            {parsed.error}
          </p>
        ) : null}
      </section>

      {result && !('error' in parsed) ? (
        <section
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: '14px',
            overflowX: 'auto',
          }}
        >
          <h3 style={{ margin: '0 0 10px 0', fontSize: '14px' }}>
            Output: {result.label} ({parsed.width} × {parsed.height})
          </h3>
          <table className="mono" style={{ borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <tbody>
              {Array.from({ length: parsed.height }, (_, r) => (
                <tr key={r}>
                  {Array.from({ length: parsed.width }, (__, c) => {
                    const v = Number(result.values[r * parsed.width + c] ?? 0);
                    const display = Number.isInteger(v) ? String(v) : v.toFixed(1);
                    return (
                      <td
                        key={c}
                        style={{
                          border: '1px solid var(--border)',
                          padding: '6px 9px',
                          textAlign: 'right',
                          minWidth: '42px',
                        }}
                      >
                        {display}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}
