import { useId, useMemo, useState } from 'react';
import { clipFloatToUint8 } from '../core/image.ts';
import { computeMSE, computePSNR, computeSSIM } from '../core/metrics.ts';
import { applyNoise, type NoiseModelId } from '../core/noise.ts';
import type { BorderMode } from '../core/types.ts';
import {
  applyOrderFilter,
  applySpatialKernel,
  buildBoxKernel,
  buildGaussianKernel,
  buildWeightedMeanKernel,
} from '../core/unit2/spatial.ts';
import { applyRestorationFilter } from '../core/unit4/restoration.ts';
import { ImageCanvas } from './ImageCanvas.tsx';

interface NoisePlaygroundProps {
  readonly cleanGray: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly borderMode: BorderMode;
}

interface FilterComparisonRow {
  readonly id: string;
  readonly name: string;
  readonly output: Uint8ClampedArray;
  readonly mse: number;
  readonly psnr: number;
  readonly ssim: number;
}

const NOISE_MODELS: ReadonlyArray<{ id: NoiseModelId; label: string; hint: string }> = [
  { id: 'gaussian', label: 'Gaussian', hint: 'Additive normal N(mean, sigma^2).' },
  { id: 'salt-and-pepper', label: 'Salt-and-pepper', hint: 'Random 255 (salt) and 0 (pepper) impulses.' },
  { id: 'uniform', label: 'Uniform', hint: 'Additive uniform values in [low, high].' },
  { id: 'rayleigh', label: 'Rayleigh', hint: 'Skewed positive noise typical of radar/ultrasound.' },
  { id: 'exponential', label: 'Exponential', hint: 'Positive exponentially decaying noise.' },
  { id: 'erlang', label: 'Erlang (gamma)', hint: 'Sum of k exponential stages.' },
  { id: 'periodic', label: 'Periodic sinusoidal', hint: 'Coherent sinusoidal stripes across (u0, v0).' },
];

export function NoisePlayground({ cleanGray, width, height, borderMode }: NoisePlaygroundProps) {
  const [model, setModel] = useState<NoiseModelId>('salt-and-pepper');
  const [seed, setSeed] = useState(42);
  const [sigma, setSigma] = useState(20);
  const [saltProb, setSaltProb] = useState(0.04);
  const [pepperProb, setPepperProb] = useState(0.04);
  const [scale, setScale] = useState(25);
  const [shapeK, setShapeK] = useState(3);
  const [amplitude, setAmplitude] = useState(35);
  const [freqU, setFreqU] = useState(12);
  const [freqV, setFreqV] = useState(12);

  const modelSelectId = useId();
  const seedInputId = useId();

  const noisyGray = useMemo(
    () =>
      applyNoise(cleanGray, width, height, {
        model,
        seed,
        mean: 0,
        sigma,
        saltProb,
        pepperProb,
        low: -sigma * 1.5,
        high: sigma * 1.5,
        scale,
        shapeK,
        amplitude,
        freqU,
        freqV,
      }),
    [cleanGray, width, height, model, seed, sigma, saltProb, pepperProb, scale, shapeK, amplitude, freqU, freqV],
  );

  const noisyMetrics = useMemo(() => {
    return {
      mse: computeMSE(cleanGray, noisyGray),
      psnr: computePSNR(cleanGray, noisyGray),
      ssim: computeSSIM(cleanGray, noisyGray, width, height),
    };
  }, [cleanGray, noisyGray, width, height]);

  const filterRows: readonly FilterComparisonRow[] = useMemo(() => {
    const candidates: Array<{ id: string; name: string; run: () => Float64Array }> = [
      {
        id: 'mean-3',
        name: 'Mean 3×3',
        run: () => applySpatialKernel(noisyGray, width, height, buildBoxKernel(3), borderMode, 'correlation'),
      },
      {
        id: 'mean-5',
        name: 'Mean 5×5',
        run: () => applySpatialKernel(noisyGray, width, height, buildBoxKernel(5), borderMode, 'correlation'),
      },
      {
        id: 'weighted-3',
        name: 'Weighted mean 3×3',
        run: () =>
          applySpatialKernel(noisyGray, width, height, buildWeightedMeanKernel(), borderMode, 'correlation'),
      },
      {
        id: 'gauss-5',
        name: 'Gaussian 5×5 (σ=1.0)',
        run: () =>
          applySpatialKernel(noisyGray, width, height, buildGaussianKernel(5, 1.0), borderMode, 'correlation'),
      },
      {
        id: 'median-3',
        name: 'Median 3×3',
        run: () => applyOrderFilter(noisyGray, width, height, 3, borderMode, 'median'),
      },
      {
        id: 'median-5',
        name: 'Median 5×5',
        run: () => applyOrderFilter(noisyGray, width, height, 5, borderMode, 'median'),
      },
      {
        id: 'min-3',
        name: 'Min 3×3',
        run: () => applyOrderFilter(noisyGray, width, height, 3, borderMode, 'min'),
      },
      {
        id: 'max-3',
        name: 'Max 3×3',
        run: () => applyOrderFilter(noisyGray, width, height, 3, borderMode, 'max'),
      },
      {
        id: 'geom-3',
        name: 'Geometric mean 3×3',
        run: () => applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'geometric-mean'),
      },
      {
        id: 'harm-3',
        name: 'Harmonic mean 3×3',
        run: () => applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'harmonic-mean'),
      },
      {
        id: 'contra-pos',
        name: 'Contraharmonic 3×3 (Q=+1.5)',
        run: () =>
          applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'contraharmonic-mean', 1.5),
      },
      {
        id: 'contra-neg',
        name: 'Contraharmonic 3×3 (Q=-1.5)',
        run: () =>
          applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'contraharmonic-mean', -1.5),
      },
      {
        id: 'midpoint-3',
        name: 'Midpoint 3×3',
        run: () => applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'midpoint'),
      },
      {
        id: 'alpha-3',
        name: 'Alpha-trimmed 3×3 (d=2)',
        run: () => applyRestorationFilter(noisyGray, width, height, 3, borderMode, 'alpha-trimmed', 2),
      },
    ];

    return candidates.map((c) => {
      const output = clipFloatToUint8(c.run());
      return {
        id: c.id,
        name: c.name,
        output,
        mse: computeMSE(cleanGray, output),
        psnr: computePSNR(cleanGray, output),
        ssim: computeSSIM(cleanGray, output, width, height),
      };
    });
  }, [cleanGray, noisyGray, width, height, borderMode]);

  const bestRow = useMemo(() => {
    return filterRows.reduce((best, cur) => (cur.psnr > best.psnr ? cur : best), filterRows[0]!);
  }, [filterRows]);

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
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px' }}>Noise playground</h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Corrupt the clean working image using a fixed seed and compare spatial filters against
              the clean reference using MSE, PSNR, and SSIM.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }} htmlFor={modelSelectId}>
            Noise model
            <select
              id={modelSelectId}
              value={model}
              onChange={(e) => setModel(e.target.value as NoiseModelId)}
              style={{ padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)' }}
            >
              {NOISE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }} htmlFor={seedInputId}>
            Fixed PRNG seed
            <input
              id={seedInputId}
              type="number"
              min={1}
              max={999999}
              value={seed}
              onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 1))}
              style={{ padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)' }}
            />
          </label>

          {model === 'gaussian' || model === 'uniform' ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
              Spread / sigma: {sigma}
              <input type="range" min={5} max={60} step={1} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} />
            </label>
          ) : null}

          {model === 'salt-and-pepper' ? (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                Salt probability: {saltProb.toFixed(2)}
                <input type="range" min={0} max={0.25} step={0.01} value={saltProb} onChange={(e) => setSaltProb(Number(e.target.value))} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                Pepper probability: {pepperProb.toFixed(2)}
                <input type="range" min={0} max={0.25} step={0.01} value={pepperProb} onChange={(e) => setPepperProb(Number(e.target.value))} />
              </label>
            </>
          ) : null}

          {model === 'rayleigh' || model === 'exponential' || model === 'erlang' ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
              Scale: {scale}
              <input type="range" min={5} max={60} step={1} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
            </label>
          ) : null}

          {model === 'erlang' ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
              Stages k: {shapeK}
              <input type="range" min={1} max={8} step={1} value={shapeK} onChange={(e) => setShapeK(Number(e.target.value))} />
            </label>
          ) : null}

          {model === 'periodic' ? (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                Amplitude: {amplitude}
                <input type="range" min={5} max={80} step={1} value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                Cycles (u0, v0): ({freqU}, {freqV})
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input type="range" min={1} max={40} value={freqU} onChange={(e) => setFreqU(Number(e.target.value))} />
                  <input type="range" min={1} max={40} value={freqV} onChange={(e) => setFreqV(Number(e.target.value))} />
                </div>
              </label>
            </>
          ) : null}
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <ImageCanvas
          data={cleanGray}
          width={width}
          height={height}
          channels={1}
          alt="Clean reference grayscale image"
          caption="Clean reference"
        />
        <ImageCanvas
          data={noisyGray}
          width={width}
          height={height}
          channels={1}
          alt="Noisy corrupted image"
          caption={`Noisy — MSE ${noisyMetrics.mse.toFixed(1)}, PSNR ${noisyMetrics.psnr.toFixed(2)} dB, SSIM ${noisyMetrics.ssim.toFixed(3)}`}
        />
      </div>

      <section
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: '14px',
        }}
      >
        <h3 style={{ marginTop: 0, fontSize: '15px' }}>
          Restoration comparison against clean reference (best PSNR: {bestRow.name})
        </h3>

        <div style={{ overflowX: 'auto', marginBottom: '12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '6px 8px' }}>Filter</th>
                <th style={{ padding: '6px 8px' }}>MSE (lower better)</th>
                <th style={{ padding: '6px 8px' }}>PSNR dB (higher better)</th>
                <th style={{ padding: '6px 8px' }}>SSIM (0–1)</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                <td style={{ padding: '6px 8px' }}>Unfiltered noisy image</td>
                <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>{noisyMetrics.mse.toFixed(2)}</td>
                <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>{noisyMetrics.psnr.toFixed(2)}</td>
                <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>{noisyMetrics.ssim.toFixed(4)}</td>
              </tr>
              {filterRows.map((row) => {
                const isBest = row.id === bestRow.id;
                return (
                  <tr
                    key={row.id}
                    style={{
                      borderBottom: '1px solid var(--border)',
                      background: isBest ? 'var(--accent-tint)' : undefined,
                      fontWeight: isBest ? 600 : 400,
                    }}
                  >
                    <td style={{ padding: '6px 8px' }}>{row.name}</td>
                    <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>{row.mse.toFixed(2)}</td>
                    <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>
                      {Number.isFinite(row.psnr) ? row.psnr.toFixed(2) : 'Inf'}
                    </td>
                    <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)' }}>{row.ssim.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '10px' }}>
          {filterRows.map((row) => (
            <ImageCanvas
              key={row.id}
              data={row.output}
              width={width}
              height={height}
              channels={1}
              alt={`${row.name} restored output`}
              caption={`${row.name} (${row.psnr.toFixed(1)} dB)`}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
