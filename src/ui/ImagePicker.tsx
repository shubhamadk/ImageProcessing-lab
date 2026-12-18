import { useState, type DragEvent } from 'react';
import { ACCEPTED_TYPES } from '../core/loading';
import { samples, sampleUrl, type Sample } from '../data/samples';
import { useImage } from './ImageContext';
import styles from './ImagePicker.module.css';

export function UploadZone({ onLoaded }: { onLoaded?: () => void }) {
  const { loadFile, loading, error } = useImage();
  const [over, setOver] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    if (await loadFile(file)) onLoaded?.();
  }
  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    void handle(e.dataTransfer.files[0]);
  }

  return (
    <div>
      <label
        className={`${styles.zone} ${over ? styles.over : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <span className={styles.zoneTitle}>Upload an image</span>
        <span className={styles.zoneHint}>Drop a PNG, JPEG or WebP here, or choose a file. It stays on your device.</span>
        <input
          type="file"
          className="visually-hidden"
          accept={ACCEPTED_TYPES.join(',')}
          onChange={(e) => { void handle(e.target.files?.[0]); e.target.value = ''; }}
        />
      </label>
      <p role="status" aria-live="polite" className={error ? styles.error : styles.status}>
        {loading ? 'Loading image…' : error ?? ''}
      </p>
    </div>
  );
}

export function SamplePicker({ onLoaded }: { onLoaded?: () => void }) {
  const { loadSample, image } = useImage();
  async function pick(s: Sample) {
    if (await loadSample(s)) onLoaded?.();
  }
  return (
    <ul className={styles.samples} aria-label="Sample images">
      {samples.map((s) => (
        <li key={s.id}>
          <button type="button" className={styles.sample} onClick={() => void pick(s)} aria-pressed={image?.source === 'sample' && image.name === s.title}>
            <img src={sampleUrl(s)} alt="" width={s.width} height={s.height} loading="lazy" />
            <span className={styles.sampleTitle}>{s.title}</span>
            <span className={styles.sampleNote}>{s.tags}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
