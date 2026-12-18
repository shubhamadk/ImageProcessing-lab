import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applyLuminance } from '../core/color';
import { displayNote, toBytes } from '../core/display';
import { borderLabels, type BorderMode } from '../core/image';
import { isBinaryImage } from '../core/morphology';
import { otsuOf } from '../core/segmentation';
import { histogram } from '../core/stats';
import { samples } from '../data/samples';
import { families, methodById, methodsInFamily } from '../methods';
import { familyLabels } from '../methods/families';
import { defaultParams, type MethodMeta, type Params, type ParamValue } from '../methods/types';
import { availableTheory } from '../theory';
import { useProcess } from '../hooks/useProcess';
import { BeforeAfter, type ViewMode } from '../ui/BeforeAfter';
import { CodingLab } from '../ui/CodingLab';
import { Gallery } from '../ui/Gallery';
import { ImageCanvas } from '../ui/ImageCanvas';
import { Histogram } from '../ui/Histogram';
import { SamplePicker, UploadZone } from '../ui/ImagePicker';
import { useImage } from '../ui/ImageContext';
import { Inspector } from '../ui/Inspector';
import { NoisePlayground } from '../ui/NoisePlayground';
import { ParamControl } from '../ui/ParamControl';
import { downloadGrayPng } from '../ui/download';
import styles from './Lab.module.css';

// KaTeX is large, so it loads only when a formula is shown.
const Formula = lazy(() => import('../ui/Formula').then((m) => ({ default: m.Formula })));

const operationText: Record<string, string> = {
  correlation: 'This method uses correlation: the kernel is not flipped. (Its kernels are symmetric or sign-only changes, so convolution would give the same magnitude.)',
  convolution: 'This method uses convolution: the kernel is flipped before it is applied.',
  'order-statistic': 'This method sorts the values in each neighbourhood.',
  nonlinear: 'This method combines the neighbourhood values with a non-linear formula, so it has no kernel.',
};

/** Read settings from the URL (p_<key>=value), used by "Try it in the lab" buttons. */
function urlParams(meta: MethodMeta, sp: URLSearchParams): Params {
  const out: Params = {};
  for (const p of meta.params) {
    const raw = sp.get(`p_${p.key}`);
    if (raw === null) continue;
    if (p.kind === 'bool') out[p.key] = raw === 'true';
    else if (p.kind === 'select' || p.kind === 'grid') out[p.key] = raw;
    else if (Number.isFinite(Number(raw))) out[p.key] = Number(raw);
  }
  return out;
}

export default function Lab() {
  const { image, loadSample, loading } = useImage();
  const [sp, setSp] = useSearchParams();
  const [border, setBorder] = useState<BorderMode>('reflect101');
  const [mode, setMode] = useState<ViewMode>('compare');
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [luma, setLuma] = useState(false);
  const [picked, setPicked] = useState<{ x: number; y: number } | null>(null);
  const [edited, setEdited] = useState<{ id: string; values: Params } | null>(null);
  const [binT, setBinT] = useState<number | null>(null);
  const [invert, setInvert] = useState(false);

  const methodParam = sp.get('method');
  const view: 'gallery' | 'method' | 'noise' | 'coding' = sp.get('view') === 'noise' ? 'noise' : sp.get('view') === 'coding' ? 'coding' : methodParam && methodById.has(methodParam) ? 'method' : 'gallery';
  const meta = view === 'method' ? methodById.get(methodParam!) : undefined;
  const familyParam = sp.get('family');
  const family = familyParam && families.includes(familyParam) ? familyParam : meta?.family ?? families[0];

  // Methods that need a black-and-white image get a visible thresholding step: Otsu's choice unless the person sets one.
  const alreadyBinary = useMemo(() => (image ? isBinaryImage(image.gray.data) : false), [image]);
  const otsuT = useMemo(() => (image ? otsuOf(image.gray.data).t + 1 : 128), [image]); // foreground is r ≥ otsu + 1
  const T = binT ?? otsuT;
  const binaryInput = useMemo(() => {
    if (!image) return null;
    const { width, height, data } = image.gray;
    if (alreadyBinary && !invert) return image.gray;
    return { width, height, data: Float32Array.from(data, (v) => ((v >= T) !== invert ? 255 : 0)) };
  }, [image, alreadyBinary, T, invert]);

  const spKey = sp.toString();
  const params = useMemo<Params>(
    () => (meta ? { ...defaultParams(meta), ...urlParams(meta, sp), ...(edited?.id === meta.id ? edited.values : {}) } : {}),
    // sp is covered by spKey
    [meta, spKey, edited], // eslint-disable-line
  );

  // "Try it in the lab" links can name a sample image to load when none is open yet.
  const sampleId = sp.get('sample');
  useEffect(() => {
    if (image || loading || !sampleId) return;
    const s = samples.find((x) => x.id === sampleId);
    if (s) void loadSample(s);
  }, [image, loading, sampleId, loadSample]);

  useEffect(() => setPicked(null), [meta?.id, image]);

  const inputImage = meta?.input === 'binary' ? binaryInput : image?.gray ?? null;
  const { result, running, error } = useProcess('detail', view === 'method' ? inputImage : null, meta, params, border);

  const inputHist = useMemo(() => (inputImage ? histogram(toBytes(inputImage.data, 'clip')) : null), [inputImage]);
  const outputBytes = useMemo(() => (result ? toBytes(result.image, result.display) : null), [result]);
  const outputHist = useMemo(() => (outputBytes ? histogram(outputBytes) : null), [outputBytes]);

  const sameSize = !!image && !!result && result.width === image.width && result.height === image.height;
  const binaryFamily = methodsInFamily(family).length > 0 && methodsInFamily(family).every((m) => m.input === 'binary');
  const secondary = result?.extras?.secondary as { label: string; image: Float32Array; width: number; height: number; display: 'minmax' | 'clip' } | undefined;
  const canLuma = !!image?.isColor && !!result && sameSize && result.display === 'clip' && result.kind === 'gray';
  const useLuma = luma && canLuma;
  const afterRgba = useMemo(() => (useLuma && image && result ? applyLuminance(image.rgba, image.gray.data, result.image) : undefined), [useLuma, image, result]);

  const go = (next: Record<string, string>) => {
    const q = new URLSearchParams(next);
    const keep = sp.get('sample');
    if (keep && !image) q.set('sample', keep);
    setSp(q, { replace: false });
  };

  if (!image) {
    return (
      <div className={styles.empty}>
        <h1>Lab</h1>
        <p>{loading && sampleId ? 'Loading the sample image…' : 'Choose an image to start.'}</p>
        <UploadZone />
        <h2>Samples</h2>
        <SamplePicker />
      </div>
    );
  }

  const familyHasNeighbourhood = methodsInFamily(family).some((m) => m.operation && m.operation !== 'point');
  const showBorder = view === 'noise' ? true : view === 'coding' ? false : view === 'gallery' ? familyHasNeighbourhood : !!meta?.operation && meta.operation !== 'point' && meta.operation !== 'frequency';

  return (
    <div className={styles.lab}>
      <nav className={styles.methods} aria-label="Methods">
        {families.map((f) => (
          <div key={f}>
            <h2 className={styles.family}>
              <button type="button" className={styles.familyBtn} aria-current={view === 'gallery' && family === f ? 'true' : undefined} onClick={() => go({ family: f })}>
                {familyLabels[f] ?? f}
              </button>
            </h2>
            <ul>
              {methodsInFamily(f).map((m) => (
                <li key={m.id}>
                  <button type="button" aria-current={view === 'method' && meta?.id === m.id ? 'true' : undefined} className={styles.method} onClick={() => go({ method: m.id })}>
                    {m.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h2 className={styles.family}>Experiments</h2>
          <ul>
            <li>
              <button type="button" className={styles.method} aria-current={view === 'noise' ? 'true' : undefined} onClick={() => go({ view: 'noise' })}>Noise playground</button>
            </li>
            <li>
              <button type="button" className={styles.method} aria-current={view === 'coding' ? 'true' : undefined} onClick={() => go({ view: 'coding' })}>Coding lab</button>
            </li>
          </ul>
        </div>
      </nav>

      <section className={styles.center} aria-label="Images">
        <div className={styles.resolution}>
          <p className={styles.resLine}>
            Working resolution: <strong>{image.width} × {image.height}</strong> pixels.{' '}
            {image.resized && <>Resized from {image.originalWidth} × {image.originalHeight} so the longest side is at most 1024 pixels. </>}
            Every result uses this size.
          </p>
          <details>
            <summary>Choose another image</summary>
            <div className={styles.change}>
              <UploadZone />
              <SamplePicker />
            </div>
          </details>
        </div>

        {view === 'gallery' && <Gallery family={family} image={binaryFamily && binaryInput ? binaryInput : image.gray} border={border} onOpen={(id) => go({ method: id })}
          note={binaryFamily ? (alreadyBinary && !invert ? 'This image is already black and white, so it is used as it is.' : `These methods need a black-and-white image. Your image was thresholded at T = ${T} (${binT === null ? 'chosen by Otsu’s method' : 'set by you'}); white is the object. Open a method to change the threshold.`) : undefined} />}
        {view === 'noise' && <NoisePlayground clean={image.gray} border={border} />}
        {view === 'coding' && <CodingLab image={image.gray} />}
        {view === 'method' && meta && (
          <>
            <p><button type="button" className="btn" onClick={() => go({ family: meta.family })}>← All {familyLabels[meta.family]?.toLowerCase() ?? 'methods'}</button></p>
            {meta.input === 'binary' && (
              <p className={styles.step}>
                <strong>Step 1.</strong> {alreadyBinary && !invert ? 'The image is already black and white.' : `The image is made black and white by a threshold at T = ${T} (${binT === null ? 'Otsu’s choice' : 'your choice'}): pixels at or above T become white objects.`} The method then works on this black-and-white image, which is the “before” picture below.
              </p>
            )}
            <BeforeAfter
              before={inputImage ?? image.gray} after={result}
              beforeRgba={useLuma ? image.rgba : undefined} afterRgba={afterRgba}
              mode={mode} onMode={setMode} zoom={zoom} onZoom={setZoom}
              picked={picked} onPick={(x, y) => setPicked({ x, y })}
            />
            <p className={styles.note} role="status" aria-live="polite">
              {running ? 'Processing…' : error ? <span className={styles.err}>{error}</span> : result ? displayNote(mode === 'difference' ? 'minmax' : result.display) : ''}
            </p>
            {!running && !error && typeof result?.extras?.note === 'string' && <p className={styles.note}>{result.extras.note}</p>}
            {!running && !error && secondary && (
              <figure className={styles.secondary}>
                <figcaption>{secondary.label}</figcaption>
                <ImageCanvas data={secondary.image} width={secondary.width} height={secondary.height} display={secondary.display} label={secondary.label} zoom="fit" />
              </figure>
            )}
            <div className={styles.hists}>
              {inputHist && <Histogram counts={inputHist} title="Input histogram" />}
              {outputHist && <Histogram counts={outputHist} title="Output histogram" />}
            </div>
            <Inspector input={inputImage ?? image.gray} meta={meta} params={params} border={border} result={result} picked={picked} onPick={(x, y) => setPicked({ x, y })} />
          </>
        )}
      </section>

      <aside className={styles.side} aria-label="Settings and explanation">
        {view === 'method' && meta && (
          <>
            <h2>{meta.name}</h2>
            <dl className={styles.effects}>
              <dt>Noise</dt><dd>{meta.effects.noise}</dd>
              <dt>Fine detail</dt><dd>{meta.effects.detail}</dd>
              <dt>Edges</dt><dd>{meta.effects.edges}</dd>
            </dl>

            {meta.params.length > 0 && (
              <fieldset className={styles.params}>
                <legend>Settings</legend>
                {meta.params.map((p) => (
                  <ParamControl
                    key={p.key} param={p} value={params[p.key] ?? p.default}
                    disabled={!!p.enabledWhen && params[p.enabledWhen.key] !== p.enabledWhen.equals}
                    onChange={(v: ParamValue) => setEdited({ id: meta.id, values: { ...params, [p.key]: v } })}
                  />
                ))}
              </fieldset>
            )}

            {meta.input === 'binary' && (
              <fieldset className={styles.params}>
                <legend>Step 1: black and white</legend>
                {alreadyBinary && !invert ? (
                  <p className={styles.small}>This image has only black and white pixels, so no threshold is needed.</p>
                ) : (
                  <>
                    <label className={styles.field}>
                      Threshold T: <strong>{T}</strong>
                      <input type="range" min={0} max={255} value={T} onChange={(e) => setBinT(Number(e.target.value))} aria-label="Threshold T" />
                    </label>
                    <p className={styles.small}>Pixels at or above T become white objects (255); the others become black background (0).</p>
                    <button type="button" className="btn" onClick={() => setBinT(null)} disabled={binT === null}>Use Otsu’s threshold (T = {otsuT})</button>
                  </>
                )}
                <label className={styles.luma}>
                  <input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
                  Objects are dark (swap black and white)
                </label>
              </fieldset>
            )}

            {canLuma && (
              <label className={styles.luma}>
                <input type="checkbox" checked={luma} onChange={(e) => setLuma(e.target.checked)} />
                Process luminance only and keep the colour
              </label>
            )}

            {meta.formula && (
              <section>
                <h3>Formula</h3>
                <Suspense fallback={<pre><code>{meta.formula}</code></pre>}>
                  <Formula tex={meta.formula} />
                </Suspense>
                {meta.symbols && <ul className={styles.symbols}>{meta.symbols.map((s) => <li key={s}>{s}</li>)}</ul>}
              </section>
            )}

            <section>
              <h3>When to use it</h3>
              <p>{meta.whenToUse}</p>
              <h3>Side effects</h3>
              <p>{meta.sideEffects}</p>
            </section>

            <section>
              <h3>Python</h3>
              <pre><code>{meta.python}</code></pre>
            </section>

            <div className={styles.actions}>
              {outputBytes && result && (
                <button type="button" className="btn btn-primary" onClick={() => downloadGrayPng(outputBytes, result.width, result.height, `${meta.id}.png`)}>
                  Download result as PNG
                </button>
              )}
              {availableTheory.has(meta.theoryId) && <Link to={`/theory/${meta.theoryId}`}>Read the theory</Link>}
            </div>
          </>
        )}

        {view === 'gallery' && (
          <>
            <h2>About this view</h2>
            <p className={styles.small}>Open a result to change settings, compare before and after, and inspect pixels.</p>
          </>
        )}
        {view === 'coding' && (
          <>
            <h2>About this view</h2>
            <p className={styles.small}>Lossless coding does not change the picture; it changes how many bits are needed to store it. The numbers describe your image as a stream of 8-bit gray values.</p>
          </>
        )}
        {view === 'noise' && (
          <>
            <h2>About this view</h2>
            <p className={styles.small}>Choose the noise and the filters in the main area. Error measures appear because your image serves as the clean reference.</p>
          </>
        )}

        <section className={styles.conventions}>
          <h3>Conventions</h3>
          {showBorder && (
            <div className={styles.border}>
              <label>
                Border handling
                <select value={border} onChange={(e) => setBorder(e.target.value as BorderMode)}>
                  {(Object.keys(borderLabels) as BorderMode[]).map((b) => <option key={b} value={b}>{borderLabels[b]}</option>)}
                </select>
              </label>
              <p className={styles.small}>Decides what a window sees beyond the image edge.{view === 'method' && meta?.operation ? ' ' + (operationText[meta.operation] ?? '') : ''}</p>
            </div>
          )}
          <p className={styles.small}>
            Gray levels: L = 256. Colour is converted to gray with 0.299 R + 0.587 G + 0.114 B.
            {image.isColor ? ' This picture has colour, so methods run on its gray version' + (canLuma ? ' unless you choose luminance only.' : '.') : ''}
            {' '}Calculations use floating point, and values are clipped to 0–255 only for display. Pixels are shown as blocks, never smoothed.
          </p>
        </section>
      </aside>
    </div>
  );
}
