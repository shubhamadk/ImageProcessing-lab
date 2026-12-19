import type { PixelInspection } from '../core/inspector.ts';

interface PixelInspectorPanelProps {
  readonly inspection: PixelInspection | null;
}

export function PixelInspectorPanel({ inspection }: PixelInspectorPanelProps) {
  if (!inspection) {
    return (
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: '12px',
          fontSize: '13.5px',
          color: 'var(--text-muted)',
        }}
      >
        <strong>Pixel inspector:</strong> Click any pixel on the image above to see its
        coordinates, neighbourhood values, kernel weights, and step-by-step arithmetic.
      </div>
    );
  }

  const gridSize = inspection.gridSize ?? 3;

  return (
    <section
      aria-label="Pixel inspector"
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <strong>Pixel inspector</strong>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
          (col x = {inspection.x}, row y = {inspection.y}) · input {inspection.inputValue} → output{' '}
          {inspection.outputValue}
        </span>
      </div>

      {inspection.neighborhood && inspection.neighborhood.length > 0 ? (
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '4px' }}>
              {gridSize}×{gridSize} input neighbourhood ({inspection.borderMode})
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridSize}, minmax(34px, auto))`,
                gap: '3px',
                fontFamily: 'var(--font-mono)',
                fontSize: '12px',
              }}
            >
              {inspection.neighborhood.map((cell, idx) => (
                <div
                  key={idx}
                  title={
                    cell.isBorderPadded
                      ? `Border-resolved from (${cell.sourceX}, ${cell.sourceY})`
                      : `Pixel (${cell.resolvedX}, ${cell.resolvedY})`
                  }
                  style={{
                    padding: '4px 6px',
                    textAlign: 'center',
                    border: '1px solid var(--border)',
                    borderRadius: '3px',
                    background: cell.dx === 0 && cell.dy === 0
                      ? 'var(--accent-tint)'
                      : cell.isBorderPadded
                        ? 'var(--surface-subtle)'
                        : 'var(--surface)',
                  }}
                >
                  {Math.round(cell.value)}
                </div>
              ))}
            </div>
          </div>

          {inspection.kind === 'kernel' ? (
            <div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                Kernel weights ({inspection.operation})
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${gridSize}, minmax(44px, auto))`,
                  gap: '3px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                }}
              >
                {inspection.neighborhood.map((cell, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '4px 6px',
                      textAlign: 'center',
                      border: '1px solid var(--border)',
                      borderRadius: '3px',
                      background: 'var(--surface)',
                    }}
                  >
                    {Number.isInteger(cell.weight) ? cell.weight : (cell.weight ?? 0).toFixed(2)}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {inspection.kind === 'order' && inspection.sortedValues ? (
        <div style={{ fontSize: '13px' }}>
          <div style={{ color: 'var(--text-muted)', marginBottom: '4px' }}>Sorted values:</div>
          <div style={{ fontFamily: 'var(--font-mono)', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {inspection.sortedValues.map((val, i) => (
              <span
                key={i}
                style={{
                  padding: '2px 6px',
                  border: '1px solid var(--border)',
                  borderRadius: '3px',
                  background: i === inspection.selectedRank ? 'var(--accent-tint)' : 'var(--surface)',
                  fontWeight: i === inspection.selectedRank ? 600 : 400,
                }}
              >
                {val}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '13.5px' }}>
        {inspection.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </section>
  );
}
