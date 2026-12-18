import { useMemo, useState, type MouseEvent } from 'react';
import { absDifference } from '../core/display';
import type { GrayImage } from '../core/image';
import { resizeNearest } from '../core/resample';
import type { MethodResult } from '../methods/types';
import { ImageCanvas } from './ImageCanvas';
import styles from './BeforeAfter.module.css';

export type ViewMode = 'compare' | 'before' | 'after' | 'difference';
const modes: { id: ViewMode; label: string }[] = [
  { id: 'compare', label: 'Slider' },
  { id: 'before', label: 'Before' },
  { id: 'after', label: 'After' },
  { id: 'difference', label: 'Difference' },
];

interface Props {
  before: GrayImage;
  after: MethodResult | null;
  /** Colour versions, when luminance-only processing is on. */
  beforeRgba?: Uint8ClampedArray;
  afterRgba?: Uint8ClampedArray;
  mode: ViewMode;
  onMode(mode: ViewMode): void;
  zoom: 'fit' | number;
  onZoom(zoom: 'fit' | number): void;
  picked: { x: number; y: number } | null;
  onPick(x: number, y: number): void;
}

export function BeforeAfter({ before, after, beforeRgba, afterRgba, mode, onMode, zoom, onZoom, picked, onPick }: Props) {
  const [split, setSplit] = useState(50);
  const width = after?.width ?? before.width;
  const height = after?.height ?? before.height;
  const resizedInput = !!after && (after.width !== before.width || after.height !== before.height);
  // A result with a different shape (for example a spectrum padded to a square) cannot be laid over the input.
  const comparable = !after || Math.abs(after.width / after.height - before.width / before.height) < 0.01;
  const shownMode: ViewMode = !comparable && (mode === 'compare' || mode === 'difference') ? 'after' : mode;
  // When the result is larger (magnification) the input is enlarged by replication so the views line up.
  const beforeData = useMemo(
    () => (resizedInput && comparable ? resizeNearest(before.data, before.width, before.height, width, height) : before.data),
    [before, resizedInput, comparable, width, height],
  );
  const diff = useMemo(() => (after && comparable ? absDifference(beforeData, after.image) : null), [beforeData, after, comparable]);
  const sized = zoom === 'fit' ? undefined : { width: width * zoom, maxWidth: 'none' };
  const colour = !!beforeRgba && !!afterRgba;

  function click(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(width - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * height)));
    onPick(x, y);
  }

  const bw = comparable ? width : before.width;
  const bh = comparable ? height : before.height;
  const beforeCanvas = (label: string) => (
    <ImageCanvas data={colour ? undefined : beforeData} rgba={colour ? beforeRgba : undefined} width={bw} height={bh} display="clip" label={label} zoom={zoom} />
  );
  const afterCanvas = (label: string) =>
    after && <ImageCanvas data={colour ? undefined : after.image} rgba={colour ? afterRgba : undefined} width={width} height={height} display={after.display} label={label} zoom={zoom} />;

  return (
    <div>
      <div className={styles.toolbar}>
        <div role="group" aria-label="View" className={styles.group}>
          {modes.map((m) => (
            <button key={m.id} type="button" className="btn" aria-pressed={shownMode === m.id} disabled={(m.id !== 'before' && !after) || (!comparable && (m.id === 'compare' || m.id === 'difference'))} onClick={() => onMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <label className={styles.zoom}>
          Zoom
          <select value={String(zoom)} onChange={(e) => onZoom(e.target.value === 'fit' ? 'fit' : Number(e.target.value))}>
            <option value="fit">Fit</option>
            <option value="1">1×</option>
            <option value="2">2×</option>
            <option value="4">4×</option>
            <option value="8">8×</option>
          </select>
        </label>
      </div>

      <div className={styles.stage}>
        {/* Clicking is a mouse shortcut; the pixel inspector's x and y fields do the same for keyboard users. */}
        <div className={styles.frame} style={sized} onClick={click}>
          {(shownMode === 'before' || !after) && beforeCanvas('Input image')}
          {after && shownMode === 'after' && afterCanvas('Result image')}
          {after && diff && shownMode === 'difference' && (
            <ImageCanvas data={diff} width={width} height={height} display="minmax" label="Absolute difference between input and result" zoom={zoom} />
          )}
          {after && shownMode === 'compare' && (
            <div className={styles.compare}>
              {beforeCanvas('Input image, left of the divider')}
              <div className={styles.over} style={{ clipPath: `inset(0 0 0 ${split}%)` }}>{afterCanvas('Result image, right of the divider')}</div>
              <div className={styles.divider} style={{ left: `${split}%` }} aria-hidden="true" />
            </div>
          )}
          {picked && picked.x < width && picked.y < height && (
            <div
              className={styles.marker}
              aria-hidden="true"
              style={{ left: `${((picked.x + 0.5) / width) * 100}%`, top: `${((picked.y + 0.5) / height) * 100}%`, width: `max(${100 / width}%, 12px)`, height: `max(${100 / height}%, 12px)` }}
            />
          )}
        </div>
      </div>

      {resizedInput && comparable && (shownMode === 'compare' || shownMode === 'difference' || shownMode === 'before') && (
        <p className={styles.hint}>The input is enlarged by pixel replication so it lines up with the larger result.</p>
      )}
      {!comparable && <p className={styles.hint}>This result has a different shape from the input, so the slider and difference views are not available.</p>}
      {after && shownMode === 'compare' && (
        <label className={styles.slider}>
          Divider position
          <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} />
        </label>
      )}
    </div>
  );
}
