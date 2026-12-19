import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { clampByte, grayToRgba, rgbaToGrayscale } from '../core/image.ts';
import { ImageCanvas } from './ImageCanvas.tsx';
import styles from './BeforeAfterViewer.module.css';

interface BeforeAfterViewerProps {
  readonly inputData: Uint8ClampedArray;
  readonly inputWidth: number;
  readonly inputHeight: number;
  readonly inputChannels: 1 | 4;
  readonly outputData: Uint8ClampedArray;
  readonly outputWidth: number;
  readonly outputHeight: number;
  readonly outputChannels: 1 | 4;
  readonly methodName: string;
  readonly selectedPixel: { x: number; y: number } | null;
  readonly onSelectPixel: (x: number, y: number) => void;
}

type ViewMode = 'slider' | 'side-by-side' | 'difference';

function renderToCanvas(
  canvas: HTMLCanvasElement,
  data: Uint8ClampedArray,
  width: number,
  height: number,
  channels: 1 | 4,
): void {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rgba = channels === 4 ? data : grayToRgba(data, width, height);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
}

export function BeforeAfterViewer({
  inputData,
  inputWidth,
  inputHeight,
  inputChannels,
  outputData,
  outputWidth,
  outputHeight,
  outputChannels,
  methodName,
  selectedPixel,
  onSelectPixel,
}: BeforeAfterViewerProps) {
  const sameSize = inputWidth === outputWidth && inputHeight === outputHeight;
  const [viewMode, setViewMode] = useState<ViewMode>(sameSize ? 'slider' : 'side-by-side');
  const [splitPct, setSplitPct] = useState(50);
  const [diffMode, setDiffMode] = useState<'abs' | 'signed'>('abs');
  const sliderId = useId();

  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!sameSize && viewMode !== 'side-by-side') {
      setViewMode('side-by-side');
    }
  }, [sameSize, viewMode]);

  useEffect(() => {
    if (viewMode !== 'slider' || !sameSize) return;
    if (beforeCanvasRef.current) {
      renderToCanvas(beforeCanvasRef.current, inputData, inputWidth, inputHeight, inputChannels);
    }
    if (afterCanvasRef.current) {
      renderToCanvas(afterCanvasRef.current, outputData, outputWidth, outputHeight, outputChannels);
    }
  }, [
    viewMode,
    sameSize,
    inputData,
    inputWidth,
    inputHeight,
    inputChannels,
    outputData,
    outputWidth,
    outputHeight,
    outputChannels,
  ]);

  const diffBuffer = useMemo(() => {
    if (!sameSize) return null;
    const inGray = inputChannels === 4 ? rgbaToGrayscale(inputData, inputWidth, inputHeight) : inputData;
    const outGray =
      outputChannels === 4 ? rgbaToGrayscale(outputData, outputWidth, outputHeight) : outputData;
    const buf = new Uint8ClampedArray(inGray.length);
    for (let i = 0; i < inGray.length; i++) {
      const delta = (outGray[i] ?? 0) - (inGray[i] ?? 0);
      buf[i] = diffMode === 'abs' ? clampByte(Math.abs(delta)) : clampByte(Math.round(128 + delta * 0.5));
    }
    return buf;
  }, [sameSize, inputData, inputWidth, inputHeight, inputChannels, outputData, outputWidth, outputHeight, outputChannels, diffMode]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>, w: number, h: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(w - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * w)));
    const y = Math.min(h - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * h)));
    onSelectPixel(x, y);
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <div className={styles.modeButtons} role="group" aria-label="Comparison view mode">
          <button
            type="button"
            disabled={!sameSize}
            aria-pressed={viewMode === 'slider'}
            className={viewMode === 'slider' ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn}
            onClick={() => setViewMode('slider')}
          >
            Before / After slider
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'side-by-side'}
            className={
              viewMode === 'side-by-side' ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn
            }
            onClick={() => setViewMode('side-by-side')}
          >
            Side by side
          </button>
          <button
            type="button"
            disabled={!sameSize}
            aria-pressed={viewMode === 'difference'}
            className={
              viewMode === 'difference' ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn
            }
            onClick={() => setViewMode('difference')}
          >
            Difference image
          </button>
        </div>

        <span className={styles.hint}>
          {sameSize
            ? 'Click on the image to inspect pixel arithmetic.'
            : `Output dimensions changed (${inputWidth}×${inputHeight} → ${outputWidth}×${outputHeight}).`}
        </span>
      </div>

      {viewMode === 'slider' && sameSize ? (
        <div className={styles.sliderStage}>
          <div className={styles.overlayBox} style={{ aspectRatio: `${inputWidth} / ${inputHeight}` }}>
            <canvas
              ref={beforeCanvasRef}
              className={styles.overlayCanvas}
              aria-label="Original input image"
            />
            <div
              className={styles.afterClip}
              style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
            >
              <canvas
                ref={afterCanvasRef}
                className={styles.overlayCanvas}
                aria-label={`${methodName} output image`}
                onClick={(e) => handleCanvasClick(e, outputWidth, outputHeight)}
              />
            </div>
            <div
              className={styles.beforeCapture}
              style={{ width: `${splitPct}%` }}
              onClick={(e) => {
                const parent = e.currentTarget.parentElement;
                if (!parent) return;
                const rect = parent.getBoundingClientRect();
                const x = Math.min(
                  inputWidth - 1,
                  Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * inputWidth)),
                );
                const y = Math.min(
                  inputHeight - 1,
                  Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * inputHeight)),
                );
                onSelectPixel(x, y);
              }}
            />
            <div className={styles.divider} style={{ left: `${splitPct}%` }} aria-hidden="true" />
            {selectedPixel ? (
              <div
                className={styles.pixelCrosshair}
                style={{
                  left: `${((selectedPixel.x + 0.5) / inputWidth) * 100}%`,
                  top: `${((selectedPixel.y + 0.5) / inputHeight) * 100}%`,
                }}
                aria-hidden="true"
              />
            ) : null}
          </div>

          <div className={styles.sliderControl}>
            <label htmlFor={sliderId} className={styles.sliderLabel}>
              Split position ({splitPct}% before / {100 - splitPct}% after)
            </label>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
            />
          </div>
        </div>
      ) : null}

      {viewMode === 'side-by-side' ? (
        <div className={styles.sideBySide}>
          <div
            onClick={(e) => {
              const canvas = e.currentTarget.querySelector('canvas');
              if (canvas) {
                const rect = canvas.getBoundingClientRect();
                const x = Math.min(
                  inputWidth - 1,
                  Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * inputWidth)),
                );
                const y = Math.min(
                  inputHeight - 1,
                  Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * inputHeight)),
                );
                onSelectPixel(x, y);
              }
            }}
          >
            <ImageCanvas
              data={inputData}
              width={inputWidth}
              height={inputHeight}
              channels={inputChannels}
              alt="Input image"
              caption={`Input (${inputWidth} × ${inputHeight})`}
            />
          </div>
          <ImageCanvas
            data={outputData}
            width={outputWidth}
            height={outputHeight}
            channels={outputChannels}
            alt={`${methodName} output`}
            caption={`Output (${outputWidth} × ${outputHeight})`}
          />
        </div>
      ) : null}

      {viewMode === 'difference' && sameSize && diffBuffer ? (
        <div className={styles.diffWrap}>
          <div className={styles.diffControls}>
            <button
              type="button"
              aria-pressed={diffMode === 'abs'}
              className={diffMode === 'abs' ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn}
              onClick={() => setDiffMode('abs')}
            >
              Absolute difference |g − f|
            </button>
            <button
              type="button"
              aria-pressed={diffMode === 'signed'}
              className={
                diffMode === 'signed' ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn
              }
              onClick={() => setDiffMode('signed')}
            >
              Signed difference (128 + (g − f)/2)
            </button>
          </div>
          <ImageCanvas
            data={diffBuffer}
            width={outputWidth}
            height={outputHeight}
            channels={1}
            alt={`${methodName} difference image`}
            caption={
              diffMode === 'abs'
                ? 'Brighter pixels changed more between input and output.'
                : 'Neutral grey (128) = no change; darker = decreased; brighter = increased.'
            }
          />
        </div>
      ) : null}
    </div>
  );
}
