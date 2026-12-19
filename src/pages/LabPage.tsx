import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { grayToRgba, rgbaToGrayscale } from '../core/image.ts';
import { inspectPixelForMethod } from '../core/inspector.ts';
import type { BorderMode, ColorMode } from '../core/types.ts';
import { getDefaultParams, getImplementedUnits, loadUnitMethods } from '../methods/registry.ts';
import type { FamilyId, MethodDefinition, ParamValue, UnitId } from '../methods/types.ts';
import { FAMILIES, getFamilyMeta, getUnitMeta, UNITS } from '../methods/units.ts';
import { useLab } from '../state/LabContext.tsx';
import { BeforeAfterViewer } from '../ui/BeforeAfterViewer.tsx';
import { HistogramChart } from '../ui/HistogramChart.tsx';
import { ImageCanvas } from '../ui/ImageCanvas.tsx';
import { KatexBlock } from '../ui/KatexBlock.tsx';
import { MatrixMode } from '../ui/MatrixMode.tsx';
import { NoisePlayground } from '../ui/NoisePlayground.tsx';
import { PipelineBuilder, type PipelineStep } from '../ui/PipelineBuilder.tsx';
import { PixelInspectorPanel } from '../ui/PixelInspectorPanel.tsx';
import { SampleUploadBar } from '../ui/SampleUploadBar.tsx';
import { JobCancelledError, processorWorker } from '../workers/client.ts';
import styles from './LabPage.module.css';

type LabTab = 'gallery' | 'detail' | 'noise' | 'pipeline' | 'matrix';

interface GalleryComputedItem {
  readonly output: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 4;
}

function parseUnitParam(value: string | null): UnitId {
  const num = Number(value);
  if (num >= 1 && num <= 7 && Number.isInteger(num)) {
    return num as UnitId;
  }
  return 2;
}

function parseParamsJson(raw: string | null): Record<string, ParamValue> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, ParamValue>;
    }
  } catch {
    // Ignore invalid URL JSON
  }
  return {};
}

function downloadOutputAsPng(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  channels: 1 | 4,
  filename: string,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rgba = channels === 4 ? data : grayToRgba(data, width, height);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

export function LabPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeUnit = parseUnitParam(searchParams.get('unit'));
  const requestedMethodId = searchParams.get('method');
  const requestedFamily = searchParams.get('family') as FamilyId | null;
  const requestedTab = searchParams.get('tab') as LabTab | null;
  const presetParams = useMemo(() => parseParamsJson(searchParams.get('params')), [searchParams]);

  const {
    workingImage,
    isLoadingImage,
    imageError,
    imageNotice,
    borderMode,
    setBorderMode,
    colorMode,
    setColorMode,
  } = useLab();

  const [showImagePicker, setShowImagePicker] = useState(false);
  const [unitMethods, setUnitMethods] = useState<readonly MethodDefinition[]>([]);
  const [isLoadingUnit, setIsLoadingUnit] = useState(false);
  const [activeTab, setActiveTab] = useState<LabTab>(requestedTab ?? 'gallery');
  const [selectedFamily, setSelectedFamily] = useState<FamilyId | 'all'>(requestedFamily ?? 'all');
  const [methodQuery, setMethodQuery] = useState('');
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(requestedMethodId);
  const [paramValues, setParamValues] = useState<Record<string, ParamValue>>({});

  const [galleryResults, setGalleryResults] = useState<Record<string, GalleryComputedItem>>({});
  const [detailResult, setDetailResult] = useState<{
    output: Uint8ClampedArray;
    width: number;
    height: number;
    channels: 1 | 4;
    displayScaling: string;
    durationMs: number;
    metadata?: Record<string, string | number>;
  } | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isProcessingDetail, setIsProcessingDetail] = useState(false);
  const [selectedPixel, setSelectedPixel] = useState<{ x: number; y: number } | null>(null);
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([
    { key: 'init-1', unit: 2, methodId: 'median-filter', params: { size: '3' } },
    { key: 'init-2', unit: 6, methodId: 'seg-otsu', params: {} },
    { key: 'init-3', unit: 5, methodId: 'morph-opening', params: { binarizeMode: 'manual', threshold: 128, invert: false, seShape: 'square', seSize: '3' } },
  ]);

  const searchId = useId();
  const familySelectId = useId();
  const borderSelectId = useId();
  const colorSelectId = useId();

  const implementedUnits = useMemo(() => new Set(getImplementedUnits()), []);

  // Sync URL queries for incoming Theory -> Lab links
  useEffect(() => {
    if (requestedTab) setActiveTab(requestedTab);
    if (requestedFamily) setSelectedFamily(requestedFamily);
    if (requestedMethodId) setSelectedMethodId(requestedMethodId);
  }, [requestedTab, requestedFamily, requestedMethodId]);

  // Load unit methods lazily
  useEffect(() => {
    let cancelled = false;
    setIsLoadingUnit(true);
    setGalleryResults({});
    setDetailResult(null);
    void loadUnitMethods(activeUnit).then((loaded) => {
      if (cancelled) return;
      setUnitMethods(loaded);
      setIsLoadingUnit(false);
      if (loaded.length > 0) {
        const target =
          (requestedMethodId ? loaded.find((m) => m.id === requestedMethodId) : undefined) ??
          loaded[0]!;
        setSelectedMethodId((prev) =>
          prev && loaded.some((m) => m.id === prev) ? prev : target.id,
        );
      } else {
        setSelectedMethodId(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeUnit, requestedMethodId]);

  const unitFamilies = useMemo(() => {
    return FAMILIES.filter((f) => f.unit === activeUnit);
  }, [activeUnit]);

  const filteredMethods = useMemo(() => {
    const q = methodQuery.trim().toLowerCase();
    return unitMethods.filter((m) => {
      if (selectedFamily !== 'all' && m.family !== selectedFamily) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.effects.summary.toLowerCase().includes(q);
    });
  }, [unitMethods, selectedFamily, methodQuery]);

  const selectedMethod = useMemo(() => {
    return unitMethods.find((m) => m.id === selectedMethodId) ?? filteredMethods[0] ?? null;
  }, [unitMethods, selectedMethodId, filteredMethods]);

  // Reset parameters when active method changes (applying any URL preset)
  useEffect(() => {
    if (!selectedMethod) {
      setParamValues({});
      return;
    }
    const defaults = getDefaultParams(selectedMethod);
    setParamValues({ ...defaults, ...presetParams });
    setSelectedPixel(null);
  }, [selectedMethod, presetParams]);

  // Progressive Gallery computation via Web Worker
  useEffect(() => {
    if (activeTab !== 'gallery' || !workingImage || filteredMethods.length === 0) {
      return;
    }
    let cancelled = false;
    const activeIds = new Set(filteredMethods.map((m) => m.id));

    setGalleryResults((prev) => {
      const next: Record<string, GalleryComputedItem> = {};
      for (const [id, val] of Object.entries(prev)) {
        if (activeIds.has(id)) next[id] = val;
      }
      return next;
    });

    const inputBuf =
      workingImage.isColor && colorMode === 'luminance' ? workingImage.rgba : workingImage.gray;
    const channels: 1 | 4 = workingImage.isColor && colorMode === 'luminance' ? 4 : 1;

    // Run sequentially/progressively so UI paints each card as it finishes without blocking
    void (async () => {
      for (const method of filteredMethods) {
        if (cancelled) break;
        try {
          const res = await processorWorker.runJob(
            {
              methodId: method.id,
              unit: method.unit,
              input: inputBuf,
              width: workingImage.width,
              height: workingImage.height,
              channels,
              params: getDefaultParams(method),
              borderMode,
              colorMode,
            },
            `gallery:${method.id}`,
          );
          if (cancelled) break;
          setGalleryResults((prev) => ({
            ...prev,
            [method.id]: {
              output: res.output,
              width: res.width,
              height: res.height,
              channels: res.channels,
            },
          }));
        } catch (err) {
          if (err instanceof JobCancelledError) continue;
        }
      }
    })();

    return () => {
      cancelled = true;
      for (const m of filteredMethods) {
        processorWorker.cancelChannel(`gallery:${m.id}`);
      }
    };
  }, [activeTab, workingImage, filteredMethods, borderMode, colorMode]);

  // Detail view computation via Web Worker (cancels stale jobs immediately on slider drag)
  useEffect(() => {
    if (activeTab !== 'detail' || !workingImage || !selectedMethod) {
      return;
    }
    let cancelled = false;
    setIsProcessingDetail(true);
    setDetailError(null);

    const inputBuf =
      workingImage.isColor && colorMode === 'luminance' ? workingImage.rgba : workingImage.gray;
    const channels: 1 | 4 = workingImage.isColor && colorMode === 'luminance' ? 4 : 1;

    void processorWorker
      .runJob(
        {
          methodId: selectedMethod.id,
          unit: selectedMethod.unit,
          input: inputBuf,
          width: workingImage.width,
          height: workingImage.height,
          channels,
          params: paramValues,
          borderMode,
          colorMode,
        },
        'detail',
      )
      .then((res) => {
        if (cancelled) return;
        setDetailResult({
          output: res.output,
          width: res.width,
          height: res.height,
          channels: res.channels,
          displayScaling: res.displayScaling,
          durationMs: res.durationMs,
          metadata: res.metadata,
        });
        setIsProcessingDetail(false);
      })
      .catch((err) => {
        if (cancelled || err instanceof JobCancelledError) return;
        setDetailError(err instanceof Error ? err.message : 'Processing failed.');
        setIsProcessingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, workingImage, selectedMethod, paramValues, borderMode, colorMode]);

  const inputGrayForCharts = workingImage?.gray ?? null;
  const outputGrayForCharts = useMemo(() => {
    if (!detailResult) return null;
    return detailResult.channels === 4
      ? rgbaToGrayscale(detailResult.output, detailResult.width, detailResult.height)
      : detailResult.output;
  }, [detailResult]);

  const pixelInspection = useMemo(() => {
    if (!selectedPixel || !workingImage || !selectedMethod || !outputGrayForCharts) {
      return null;
    }
    if (
      detailResult &&
      (detailResult.width !== workingImage.width || detailResult.height !== workingImage.height)
    ) {
      return null;
    }
    return inspectPixelForMethod(
      selectedMethod,
      workingImage.gray,
      outputGrayForCharts,
      workingImage.width,
      workingImage.height,
      selectedPixel.x,
      selectedPixel.y,
      paramValues,
      borderMode,
    );
  }, [
    selectedPixel,
    workingImage,
    selectedMethod,
    outputGrayForCharts,
    detailResult,
    paramValues,
    borderMode,
  ]);

  const kernelDisplay = useMemo(() => {
    if (!selectedMethod?.kernel) return null;
    return selectedMethod.kernel.values(paramValues);
  }, [selectedMethod, paramValues]);

  const unitMeta = getUnitMeta(activeUnit);

  return (
    <div>
      <div className={styles.topBar}>
        <div className={styles.statusRow}>
          <strong>{workingImage ? workingImage.name : 'No image loaded'}</strong>
          {workingImage ? (
            <>
              <span className={styles.monoBadge} data-testid="working-resolution">
                Working resolution: {workingImage.width} × {workingImage.height} px
              </span>
              <span className={styles.monoBadge}>
                {workingImage.isColor ? 'Colour (RGB)' : 'Grayscale (8-bit)'}
              </span>
            </>
          ) : null}
        </div>

        <button
          type="button"
          className={styles.toggleBtn}
          aria-expanded={showImagePicker}
          onClick={() => setShowImagePicker((v) => !v)}
        >
          {showImagePicker ? 'Hide image picker' : 'Change image or upload'}
        </button>
      </div>

      {imageError ? (
        <div role="alert" className={styles.emptyState} style={{ marginBottom: '16px' }}>
          {imageError}
        </div>
      ) : null}

      {imageNotice && !showImagePicker ? (
        <div role="status" className={styles.emptyState} style={{ marginBottom: '16px' }}>
          {imageNotice}
        </div>
      ) : null}

      {showImagePicker ? (
        <div className={styles.sampleDrawer}>
          <SampleUploadBar onSelected={() => setShowImagePicker(false)} />
        </div>
      ) : null}

      <div className={styles.workspace}>
        {/* Left sidebar: Units, Family filter, and Method list */}
        <aside className={styles.panel} aria-label="Curriculum units and methods">
          <h2 className={styles.panelTitle}>Units</h2>
          <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {UNITS.map((u) => {
              const isSelected = u.id === activeUnit;
              const ready = implementedUnits.has(u.id);
              return (
                <div key={u.id} role="listitem">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    className={
                      isSelected ? `${styles.unitButton} ${styles.unitButtonActive}` : styles.unitButton
                    }
                    onClick={() => {
                      setSelectedFamily('all');
                      setSearchParams({ unit: String(u.id) });
                    }}
                  >
                    <span>
                      Unit {u.id}: {u.shortTitle}
                    </span>
                    {!ready ? (
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Soon</span>
                    ) : null}
                  </button>
                </div>
              );
            })}
          </div>

          <div className={styles.divider}>
            <div className={styles.controlGroup}>
              <label htmlFor={familySelectId} className={styles.controlLabel}>
                Family ({unitMeta.shortTitle})
              </label>
              <select
                id={familySelectId}
                className={styles.selectInput}
                value={selectedFamily}
                onChange={(e) => setSelectedFamily(e.target.value as FamilyId | 'all')}
              >
                <option value="all">All families in Unit {activeUnit}</option>
                {unitFamilies.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.controlGroup}>
            <label htmlFor={searchId} className={styles.controlLabel}>
              Filter methods
            </label>
            <input
              id={searchId}
              type="search"
              className={styles.searchInput}
              placeholder="Search name or effect…"
              value={methodQuery}
              onChange={(e) => setMethodQuery(e.target.value)}
            />
          </div>

          <div>
            <h3 className={styles.panelTitle} style={{ marginBottom: '6px' }}>
              Methods ({filteredMethods.length})
            </h3>
            {isLoadingUnit ? (
              <p style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>Loading unit…</p>
            ) : filteredMethods.length === 0 ? (
              <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginBottom: 0 }}>
                {unitMethods.length === 0
                  ? `No methods are implemented for Unit ${activeUnit} yet.`
                  : 'No methods match the current filter.'}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {filteredMethods.map((m) => {
                  const active = selectedMethod?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      className={
                        active ? `${styles.methodButton} ${styles.methodButtonActive}` : styles.methodButton
                      }
                      onClick={() => {
                        setSelectedMethodId(m.id);
                        setActiveTab('detail');
                      }}
                    >
                      <span>{m.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Centre stage: Gallery / Detail / Noise playground */}
        <section className={styles.stage} aria-label="Image workspace">
          <div className={styles.tabBar} role="tablist" aria-label="Workspace mode">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gallery'}
              className={activeTab === 'gallery' ? `${styles.tabBtn} ${styles.tabBtnActive}` : styles.tabBtn}
              onClick={() => setActiveTab('gallery')}
            >
              Gallery ({filteredMethods.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'detail'}
              className={activeTab === 'detail' ? `${styles.tabBtn} ${styles.tabBtnActive}` : styles.tabBtn}
              onClick={() => setActiveTab('detail')}
            >
              Detail view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'noise'}
              className={activeTab === 'noise' ? `${styles.tabBtn} ${styles.tabBtnActive}` : styles.tabBtn}
              onClick={() => setActiveTab('noise')}
            >
              Noise playground
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pipeline'}
              className={activeTab === 'pipeline' ? `${styles.tabBtn} ${styles.tabBtnActive}` : styles.tabBtn}
              onClick={() => setActiveTab('pipeline')}
            >
              Pipeline ({pipelineSteps.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matrix'}
              className={activeTab === 'matrix' ? `${styles.tabBtn} ${styles.tabBtnActive}` : styles.tabBtn}
              onClick={() => setActiveTab('matrix')}
            >
              Matrix mode
            </button>
          </div>

          {activeTab === 'matrix' ? (
            <MatrixMode borderMode={borderMode} />
          ) : isLoadingImage || !workingImage ? (
            <div className={styles.emptyState}>
              {isLoadingImage ? 'Decoding image in browser…' : 'Select a sample image or upload a file.'}
            </div>
          ) : activeTab === 'pipeline' ? (
            <PipelineBuilder
              inputGray={workingImage.gray}
              width={workingImage.width}
              height={workingImage.height}
              borderMode={borderMode}
              colorMode={colorMode}
              steps={pipelineSteps}
              onChangeSteps={setPipelineSteps}
            />
          ) : activeTab === 'noise' ? (
            <NoisePlayground
              cleanGray={workingImage.gray}
              width={workingImage.width}
              height={workingImage.height}
              borderMode={borderMode}
            />
          ) : filteredMethods.length === 0 ? (
            <div className={styles.emptyState}>
              Unit {activeUnit} methods are not implemented yet. Switch to an implemented unit (2, 3, or 4) or the Noise playground.
            </div>
          ) : activeTab === 'gallery' ? (
            <div className={styles.galleryGrid}>
              {filteredMethods.map((method) => {
                const computed = galleryResults[method.id];
                const isSelected = selectedMethod?.id === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    className={
                      isSelected
                        ? `${styles.galleryCard} ${styles.galleryCardActive}`
                        : styles.galleryCard
                    }
                    onClick={() => {
                      setSelectedMethodId(method.id);
                      setActiveTab('detail');
                    }}
                  >
                    {computed ? (
                      <ImageCanvas
                        data={computed.output}
                        width={computed.width}
                        height={computed.height}
                        channels={computed.channels}
                        alt={`${method.name} preview`}
                      />
                    ) : (
                      <div
                        style={{
                          aspectRatio: `${workingImage.width} / ${workingImage.height}`,
                          background: 'var(--image-surround)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '12.5px',
                          color: 'var(--text-muted)',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        Computing…
                      </div>
                    )}
                    <div className={styles.galleryCardTitle}>{method.name}</div>
                    <div className={styles.galleryCardEffect}>{method.effects.summary}</div>
                  </button>
                );
              })}
            </div>
          ) : selectedMethod ? (
            <>
              {detailError ? (
                <div role="alert" className={styles.emptyState}>
                  {detailError}
                </div>
              ) : null}

              <div className={styles.detailActions}>
                <div>
                  <strong style={{ fontSize: '16px' }}>{selectedMethod.name}</strong>
                  <span style={{ marginLeft: '10px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    {getFamilyMeta(selectedMethod.family)?.label}
                    {isProcessingDetail ? ' · updating…' : detailResult ? ` · ${detailResult.durationMs} ms` : ''}
                  </span>
                </div>

                {detailResult ? (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => {
                        setPipelineSteps((prev) => [
                          ...prev,
                          {
                            key: `sent-${Date.now()}`,
                            unit: selectedMethod.unit,
                            methodId: selectedMethod.id,
                            params: { ...paramValues },
                          },
                        ]);
                        setActiveTab('pipeline');
                      }}
                    >
                      Send to pipeline
                    </button>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() =>
                        downloadOutputAsPng(
                          detailResult.output,
                          detailResult.width,
                          detailResult.height,
                          detailResult.channels,
                          `${selectedMethod.id}.png`,
                        )
                      }
                    >
                      Download PNG
                    </button>
                  </div>
                ) : null}
              </div>

              {detailResult ? (
                <>
                  <BeforeAfterViewer
                    inputData={
                      workingImage.isColor &&
                      colorMode === 'luminance' &&
                      selectedMethod.supportsColorLuminance
                        ? workingImage.rgba
                        : workingImage.gray
                    }
                    inputWidth={workingImage.width}
                    inputHeight={workingImage.height}
                    inputChannels={
                      workingImage.isColor &&
                      colorMode === 'luminance' &&
                      selectedMethod.supportsColorLuminance
                        ? 4
                        : 1
                    }
                    outputData={detailResult.output}
                    outputWidth={detailResult.width}
                    outputHeight={detailResult.height}
                    outputChannels={detailResult.channels}
                    methodName={selectedMethod.name}
                    selectedPixel={selectedPixel}
                    onSelectPixel={(x, y) => setSelectedPixel({ x, y })}
                  />

                  {detailResult.metadata && Object.keys(detailResult.metadata).length > 0 ? (
                    <section aria-label="Quantitative metrics" className={styles.metricsGrid}>
                      {Object.entries(detailResult.metadata).map(([label, value]) => (
                        <div key={label} className={styles.metricTile}>
                          <span className={styles.metricLabel}>{label}</span>
                          <strong className={styles.metricValue}>{String(value)}</strong>
                        </div>
                      ))}
                    </section>
                  ) : null}

                  <PixelInspectorPanel inspection={pixelInspection} />

                  {inputGrayForCharts && outputGrayForCharts ? (
                    <div className={styles.histRow}>
                      <HistogramChart data={inputGrayForCharts} title="Input histogram" />
                      <HistogramChart data={outputGrayForCharts} title="Output histogram" />
                    </div>
                  ) : null}
                </>
              ) : (
                <div className={styles.emptyState}>Computing {selectedMethod.name}…</div>
              )}
            </>
          ) : null}
        </section>

        {/* Right column: Parameters, Conventions, Formula, Effects, Theory link */}
        <aside className={styles.panel} aria-label="Parameters and explanation">
          <h2 className={styles.panelTitle}>Parameters &amp; conventions</h2>

          {selectedMethod ? (
            <>
              {selectedMethod.parameters.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                  This method has no tunable parameters.
                </p>
              ) : (
                selectedMethod.parameters.map((param) => {
                  const value = paramValues[param.key] ?? param.default;
                  if (param.kind === 'number') {
                    const numVal = Number(value);
                    return (
                      <label key={param.key} className={styles.controlGroup}>
                        <span className={styles.controlLabel}>
                          <span>{param.label}</span>
                          <span className="mono">{numVal}</span>
                        </span>
                        <input
                          type="range"
                          min={param.min}
                          max={param.max}
                          step={param.step}
                          value={numVal}
                          onChange={(e) =>
                            setParamValues((prev) => ({
                              ...prev,
                              [param.key]: Number(e.target.value),
                            }))
                          }
                        />
                        <span className={styles.controlHint}>{param.description}</span>
                      </label>
                    );
                  }
                  if (param.kind === 'select') {
                    return (
                      <label key={param.key} className={styles.controlGroup}>
                        <span className={styles.controlLabel}>{param.label}</span>
                        <select
                          className={styles.selectInput}
                          value={String(value)}
                          onChange={(e) =>
                            setParamValues((prev) => ({
                              ...prev,
                              [param.key]: e.target.value,
                            }))
                          }
                        >
                          {param.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <span className={styles.controlHint}>{param.description}</span>
                      </label>
                    );
                  }
                  return (
                    <label
                      key={param.key}
                      style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '13px' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 500 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(e) =>
                            setParamValues((prev) => ({
                              ...prev,
                              [param.key]: e.target.checked,
                            }))
                          }
                        />
                        {param.label}
                      </span>
                      <span className={styles.controlHint}>{param.description}</span>
                    </label>
                  );
                })
              )}

              <div className={styles.divider}>
                <div className={styles.controlGroup} style={{ marginBottom: '8px' }}>
                  <label htmlFor={colorSelectId} className={styles.controlLabel}>
                    Colour handling
                  </label>
                  <select
                    id={colorSelectId}
                    className={styles.selectInput}
                    value={colorMode}
                    onChange={(e) => setColorMode(e.target.value as ColorMode)}
                    disabled={!selectedMethod.supportsColorLuminance}
                  >
                    <option value="grayscale">Grayscale (0.299R + 0.587G + 0.114B)</option>
                    <option value="luminance">Luminance (Y) only</option>
                  </select>
                </div>

                {selectedMethod.usesBorderHandling ? (
                  <div className={styles.controlGroup}>
                    <label htmlFor={borderSelectId} className={styles.controlLabel}>
                      Border handling
                    </label>
                    <select
                      id={borderSelectId}
                      className={styles.selectInput}
                      value={borderMode}
                      onChange={(e) => setBorderMode(e.target.value as BorderMode)}
                    >
                      <option value="reflect101">Reflect without edge repeat (REFLECT_101)</option>
                      <option value="replicate">Replicate edge pixels</option>
                      <option value="zero">Zero padding</option>
                    </select>
                  </div>
                ) : null}
              </div>

              {selectedMethod.formula ? (
                <div className={styles.divider}>
                  <h3 className={styles.panelTitle}>Formula</h3>
                  <KatexBlock latex={selectedMethod.formula.latex} />
                  <ul style={{ margin: '4px 0 0 0', paddingLeft: '18px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    {selectedMethod.formula.symbols.map((s) => (
                      <li key={s.symbol}>
                        <code>{s.symbol}</code>: {s.meaning}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {kernelDisplay && selectedMethod.kernel ? (
                <div className={styles.divider}>
                  <h3 className={styles.panelTitle}>
                    Kernel ({selectedMethod.kernel.operation})
                  </h3>
                  <p className={styles.controlHint} style={{ margin: '4px 0 6px 0' }}>
                    {selectedMethod.kernel.label}
                    {kernelDisplay.divisor && kernelDisplay.divisor !== 1
                      ? ` (÷ ${Number.isInteger(kernelDisplay.divisor) ? kernelDisplay.divisor : kernelDisplay.divisor.toFixed(2)})`
                      : ''}
                  </p>
                  <div
                    className={styles.kernelMatrix}
                    style={{ gridTemplateColumns: `repeat(${kernelDisplay.cols}, minmax(28px, 1fr))` }}
                  >
                    {kernelDisplay.weights.map((w, i) => (
                      <div key={i} className={styles.kernelCell}>
                        {Number.isInteger(w) ? w : w.toFixed(3)}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className={styles.divider} style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <h3 className={styles.panelTitle}>Behaviour</h3>
                <div>
                  <strong>Noise:</strong> {selectedMethod.effects.noise}
                </div>
                <div>
                  <strong>Detail:</strong> {selectedMethod.effects.detail}
                </div>
                <div>
                  <strong>Edges:</strong> {selectedMethod.effects.edges}
                </div>
                <div>
                  <strong>When to use:</strong> {selectedMethod.whenToUse}
                </div>
                <div>
                  <strong>Side effects:</strong> {selectedMethod.sideEffects}
                </div>
              </div>

              <div className={styles.divider}>
                <h3 className={styles.panelTitle} style={{ marginBottom: '6px' }}>
                  Python equivalent
                </h3>
                <pre className={styles.codeBlock}>
                  <code>{selectedMethod.pythonEquivalent}</code>
                </pre>
              </div>

              <div className={styles.divider}>
                <Link
                  to={`/theory/${selectedMethod.theoryId}`}
                  style={{ fontWeight: 500, fontSize: '13.5px' }}
                >
                  Open matching theory page →
                </Link>
              </div>
            </>
          ) : (
            <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', margin: 0 }}>
              Select a method to inspect its parameters, formula, and behaviour.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
