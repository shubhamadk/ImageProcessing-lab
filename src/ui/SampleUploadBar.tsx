import { useId, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { SAMPLE_IMAGES } from '../core/samples.ts';
import { useLab } from '../state/LabContext.tsx';
import styles from './SampleUploadBar.module.css';

interface SampleUploadBarProps {
  readonly compact?: boolean;
  readonly onSelected?: () => void;
}

export function SampleUploadBar({ compact = false, onSelected }: SampleUploadBarProps) {
  const {
    selectedSampleId,
    selectSample,
    uploadFile,
    imageError,
    imageNotice,
    clearImageError,
    isLoadingImage,
  } = useLab();

  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }
    await uploadFile(file);
    onSelected?.();
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    await handleFiles(event.dataTransfer.files);
  };

  return (
    <div className={styles.container}>
      <div
        className={isDragging ? `${styles.dropzone} ${styles.dropzoneActive}` : styles.dropzone}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          void handleDrop(e);
        }}
      >
        <div className={styles.dropText}>
          <label htmlFor={inputId} className={styles.dropTitle}>
            Upload an image from your device
          </label>
          <span className={styles.dropHint}>
            Drag and drop or choose a PNG, JPEG, or WebP file. Images larger than 1024 px are resized locally; nothing is uploaded to a server.
          </span>
        </div>

        <div>
          <input
            id={inputId}
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className={styles.uploadButton}
            disabled={isLoadingImage}
            onClick={() => fileInputRef.current?.click()}
          >
            Choose image
          </button>
        </div>
      </div>

      {imageError ? (
        <div role="alert" className={styles.errorBox}>
          <span>{imageError}</span>
          <button type="button" className={styles.dismissBtn} onClick={clearImageError}>
            Dismiss
          </button>
        </div>
      ) : null}

      {imageNotice ? (
        <div role="status" className={styles.noticeBox}>
          {imageNotice}
        </div>
      ) : null}

      {!compact ? (
        <div className={styles.sampleGrid} role="list" aria-label="Sample images">
          {SAMPLE_IMAGES.map((sample) => {
            const isActive = selectedSampleId === sample.id;
            return (
              <div key={sample.id} role="listitem" style={{ display: 'flex' }}>
                <button
                  type="button"
                  aria-pressed={isActive}
                  style={{ width: '100%' }}
                  className={
                    isActive ? `${styles.sampleCard} ${styles.sampleCardActive}` : styles.sampleCard
                  }
                  onClick={() => {
                    void selectSample(sample).then(() => onSelected?.());
                  }}
                >
                  <div className={styles.thumbWrap}>
                    <img
                      src={sample.url}
                      alt={`${sample.title} sample`}
                      className={styles.thumb}
                      width={120}
                      height={120}
                      loading="lazy"
                    />
                  </div>
                  <div>
                    <div className={styles.sampleTitle}>{sample.title}</div>
                    <div className={styles.sampleCategory}>{sample.category}</div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
