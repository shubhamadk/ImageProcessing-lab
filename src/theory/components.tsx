import { Link } from 'react-router-dom';
import type { ParamValue, UnitId } from '../methods/types.ts';

interface TryInLabProps {
  readonly unit: UnitId;
  readonly methodId: string;
  readonly label?: string;
  readonly params?: Record<string, ParamValue>;
}

export function TryInLab({ unit, methodId, label = 'Try it in the lab', params }: TryInLabProps) {
  const qs = new URLSearchParams({
    unit: String(unit),
    method: methodId,
    tab: 'detail',
  });
  if (params) {
    qs.set('params', JSON.stringify(params));
  }

  return (
    <div style={{ margin: '18px 0 8px 0' }}>
      <Link
        to={`/lab?${qs.toString()}`}
        style={{
          display: 'inline-block',
          background: 'var(--accent)',
          color: 'var(--accent-text)',
          padding: '8px 14px',
          borderRadius: 'var(--radius-sm)',
          textDecoration: 'none',
          fontFamily: 'var(--font-sans)',
          fontSize: '14px',
          fontWeight: 500,
        }}
      >
        {label} →
      </Link>
    </div>
  );
}

export function PointCurvesFigure() {
  const toPath = (fn: (t: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = 35 + t * 180;
      const y = 185 - fn(t) * 155;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 260 210" width="100%" style={{ maxWidth: '340px', display: 'block' }} role="img" aria-label="Comparison of negative, log, gamma, and identity intensity curves">
        <line x1="35" y1="185" x2="225" y2="185" stroke="currentColor" strokeWidth="1.2" />
        <line x1="35" y1="185" x2="35" y2="20" stroke="currentColor" strokeWidth="1.2" />
        <path d={toPath((t) => t)} fill="none" stroke="var(--text-muted)" strokeDasharray="4 3" strokeWidth="1.3" />
        <path d={toPath((t) => 1 - t)} fill="none" stroke="#9e2a2b" strokeWidth="1.8" />
        <path d={toPath((t) => Math.pow(t, 0.4))} fill="none" stroke="var(--accent)" strokeWidth="2" />
        <path d={toPath((t) => Math.pow(t, 2.5))} fill="none" stroke="#2d6a4f" strokeWidth="1.8" />
        <text x="130" y="203" textAnchor="middle" fontSize="11" fill="currentColor">Input intensity r</text>
        <text x="14" y="105" textAnchor="middle" fontSize="11" fill="currentColor" transform="rotate(-90 14 105)">Output s</text>
        <text x="82" y="54" fontSize="10.5" fill="var(--accent)">γ = 0.4 (brighten)</text>
        <text x="148" y="156" fontSize="10.5" fill="#2d6a4f">γ = 2.5 (darken)</text>
        <text x="150" y="64" fontSize="10.5" fill="#9e2a2b">negative</text>
      </svg>
      <figcaption style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
        Point transforms remap each input level r independently: curves above the dashed identity line lift dark tones; curves below it darken shadows.
      </figcaption>
    </figure>
  );
}

export function KernelSlideFigure() {
  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 380 125" width="100%" style={{ maxWidth: '460px', display: 'block' }} role="img" aria-label="3x3 neighbourhood window multiplied by kernel weights to produce a single centre pixel">
        {/* Input 5x4 grid */}
        {Array.from({ length: 4 }, (_, r) =>
          Array.from({ length: 5 }, (__, c) => {
            const inWindow = r <= 2 && c <= 2;
            const isCentre = r === 1 && c === 1;
            return (
              <rect
                key={`${r}-${c}`}
                x={12 + c * 24}
                y={14 + r * 24}
                width="24"
                height="24"
                fill={isCentre ? 'var(--accent-tint)' : inWindow ? 'var(--surface)' : 'transparent'}
                stroke={inWindow ? 'var(--accent)' : 'var(--border)'}
                strokeWidth={inWindow ? '1.5' : '1'}
              />
            );
          }),
        )}
        <text x="72" y="120" textAnchor="middle" fontSize="11" fill="currentColor">Input patch S(x, y)</text>

        <text x="152" y="66" fontSize="14" fill="currentColor">⊗</text>

        {/* 3x3 kernel */}
        {Array.from({ length: 3 }, (_, r) =>
          Array.from({ length: 3 }, (__, c) => (
            <g key={`k-${r}-${c}`}>
              <rect x={175 + c * 24} y={26 + r * 24} width="24" height="24" fill="var(--surface)" stroke="var(--border)" />
              <text x={187 + c * 24} y={42 + r * 24} textAnchor="middle" fontSize="10.5" fill="currentColor">
                w
              </text>
            </g>
          )),
        )}
        <text x="211" y="120" textAnchor="middle" fontSize="11" fill="currentColor">Kernel w(s, t)</text>

        <text x="266" y="66" fontSize="14" fill="currentColor">→</text>

        <rect x="298" y="46" width="32" height="32" fill="var(--accent-tint)" stroke="var(--accent)" strokeWidth="1.8" />
        <text x="314" y="66" textAnchor="middle" fontSize="11.5" fill="currentColor">g(x,y)</text>
        <text x="314" y="120" textAnchor="middle" fontSize="11" fill="currentColor">Single output pixel</text>
      </svg>
      <figcaption style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
        Each output pixel g(x, y) is computed from the local window centred at (x, y) in the input image.
      </figcaption>
    </figure>
  );
}

export function MagnificationFigure() {
  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 360 110" width="100%" style={{ maxWidth: '420px', display: 'block' }} role="img" aria-label="Replication duplicates pixels into flat blocks whereas bilinear interpolation blends four surrounding values">
        <rect x="12" y="18" width="32" height="32" fill="#3a3a3a" stroke="var(--border)" />
        <rect x="44" y="18" width="32" height="32" fill="#3a3a3a" stroke="var(--border)" />
        <rect x="76" y="18" width="32" height="32" fill="#d9d9d9" stroke="var(--border)" />
        <rect x="108" y="18" width="32" height="32" fill="#d9d9d9" stroke="var(--border)" />
        <text x="76" y="74" textAnchor="middle" fontSize="11" fill="currentColor">Replication: sharp 2×2 blocks</text>

        <rect x="200" y="18" width="32" height="32" fill="#3a3a3a" stroke="var(--border)" />
        <rect x="232" y="18" width="32" height="32" fill="#707070" stroke="var(--border)" />
        <rect x="264" y="18" width="32" height="32" fill="#a6a6a6" stroke="var(--border)" />
        <rect x="296" y="18" width="32" height="32" fill="#d9d9d9" stroke="var(--border)" />
        <text x="264" y="74" textAnchor="middle" fontSize="11" fill="currentColor">Bilinear: smooth gradient steps</text>
      </svg>
    </figure>
  );
}

export function FrequencyResponseFigure() {
  const pathFor = (fn: (d: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const d = (i / 80) * 2.2;
      const x = 35 + (d / 2.2) * 200;
      const y = 165 - fn(d) * 130;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 270 190" width="100%" style={{ maxWidth: '380px', display: 'block' }} role="img" aria-label="1-D radial cross section comparing Ideal, Butterworth n=2, and Gaussian low-pass filter responses">
        <line x1="35" y1="165" x2="240" y2="165" stroke="currentColor" strokeWidth="1.2" />
        <line x1="35" y1="165" x2="35" y2="20" stroke="currentColor" strokeWidth="1.2" />
        <line x1="126" y1="165" x2="126" y2="30" stroke="var(--border)" strokeDasharray="3 3" />
        <path d={pathFor((d) => (d <= 1 ? 1 : 0))} fill="none" stroke="#9e2a2b" strokeWidth="1.8" />
        <path d={pathFor((d) => 1 / (1 + Math.pow(d, 4)))} fill="none" stroke="var(--accent)" strokeWidth="2" />
        <path d={pathFor((d) => Math.exp(-(d * d) / 2))} fill="none" stroke="#2d6a4f" strokeWidth="1.8" />
        <text x="126" y="180" textAnchor="middle" fontSize="10.5" fill="currentColor">D = D₀</text>
        <text x="200" y="180" fontSize="10.5" fill="currentColor">Radius D</text>
        <text x="148" y="45" fontSize="10.5" fill="#9e2a2b">Ideal (brick wall)</text>
        <text x="148" y="61" fontSize="10.5" fill="var(--accent)">Butterworth (n=2)</text>
        <text x="148" y="77" fontSize="10.5" fill="#2d6a4f">Gaussian</text>
      </svg>
      <figcaption style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
        Radial transfer functions normalized by D₀. Only Gaussian drops monotonically with zero ringing in spatial space.
      </figcaption>
    </figure>
  );
}

export function DegradationDiagram() {
  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 430 92" width="100%" style={{ maxWidth: '500px', display: 'block' }} role="img" aria-label="Image degradation pipeline: f convolved with h plus additive noise eta yields g">
        <rect x="6" y="28" width="54" height="32" rx="4" fill="var(--surface)" stroke="var(--border)" />
        <text x="33" y="48" textAnchor="middle" fontSize="11.5" fill="currentColor">f(x,y)</text>
        <text x="72" y="48" fontSize="13" fill="currentColor">→</text>
        <rect x="88" y="28" width="76" height="32" rx="4" fill="var(--surface)" stroke="var(--accent)" />
        <text x="126" y="48" textAnchor="middle" fontSize="11.5" fill="currentColor">Blur H(u,v)</text>
        <text x="176" y="48" fontSize="13" fill="currentColor">→</text>
        <circle cx="204" cy="44" r="13" fill="var(--surface)" stroke="var(--border)" />
        <text x="204" y="48" textAnchor="middle" fontSize="13" fill="currentColor">+</text>
        <text x="204" y="16" textAnchor="middle" fontSize="10.5" fill="var(--text-muted)">η(x,y) noise</text>
        <line x1="204" y1="20" x2="204" y2="30" stroke="var(--text-muted)" />
        <text x="228" y="48" fontSize="13" fill="currentColor">→</text>
        <rect x="246" y="28" width="56" height="32" rx="4" fill="var(--surface)" stroke="var(--border)" />
        <text x="274" y="48" textAnchor="middle" fontSize="11.5" fill="currentColor">g(x,y)</text>
        <text x="313" y="48" fontSize="13" fill="currentColor">→</text>
        <rect x="330" y="28" width="90" height="32" rx="4" fill="var(--accent-tint)" stroke="var(--accent)" />
        <text x="375" y="48" textAnchor="middle" fontSize="11" fill="currentColor">Restore f̂(x,y)</text>
      </svg>
      <figcaption style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
        Restoration inverts a known linear blur h while controlling amplification of additive noise η.
      </figcaption>
    </figure>
  );
}

export function MorphologyFigure() {
  return (
    <figure style={{ margin: '14px 0', background: 'var(--surface-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
      <svg viewBox="0 0 380 110" width="100%" style={{ maxWidth: '460px', display: 'block' }} role="img" aria-label="Binary erosion shrinks a square while dilation expands it using a 3x3 structuring element">
        <rect x="20" y="20" width="60" height="60" fill="var(--accent-tint)" stroke="var(--accent)" strokeWidth="1.5" />
        <text x="50" y="98" textAnchor="middle" fontSize="11" fill="currentColor">Input A</text>

        <rect x="148" y="32" width="36" height="36" fill="var(--accent)" stroke="var(--accent)" />
        <rect x="136" y="20" width="60" height="60" fill="none" stroke="var(--text-muted)" strokeDasharray="3 3" />
        <text x="166" y="98" textAnchor="middle" fontSize="11" fill="currentColor">Erosion A ⊖ B</text>

        <rect x="274" y="10" width="80" height="80" fill="var(--accent-tint)" stroke="var(--accent)" strokeWidth="1.5" />
        <rect x="284" y="20" width="60" height="60" fill="none" stroke="var(--text-muted)" strokeDasharray="3 3" />
        <text x="314" y="98" textAnchor="middle" fontSize="11" fill="currentColor">Dilation A ⊕ B</text>
      </svg>
      <figcaption style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
        Erosion keeps only positions where the structuring element B fits completely inside A; dilation keeps positions where reflected B overlaps A.
      </figcaption>
    </figure>
  );
}

export const MDX_COMPONENTS = {
  TryInLab,
  PointCurvesFigure,
  KernelSlideFigure,
  MagnificationFigure,
  FrequencyResponseFigure,
  DegradationDiagram,
  MorphologyFigure,
};
