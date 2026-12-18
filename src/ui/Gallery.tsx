import { useMemo } from 'react';
import type { BorderMode, GrayImage } from '../core/image';
import { centreCrop } from '../core/resample';
import { familyLabels, } from '../methods/families';
import { methodsInFamily } from '../methods';
import type { MethodMeta, MethodResult } from '../methods/types';
import { useGallery, type TileState } from '../hooks/useGallery';
import { ImageCanvas } from './ImageCanvas';
import styles from './Gallery.module.css';

function Tile({ meta, state, image, onOpen }: { meta: MethodMeta; state: TileState | undefined; image: GrayImage; onOpen(): void }) {
  const result: MethodResult | null = state?.status === 'done' ? state.result : null;
  const cropped = !!result && (result.width !== image.width || result.height !== image.height);
  const data = useMemo(
    () => (result ? (cropped ? centreCrop(result.image, result.width, result.height, image.width, image.height) : result.image) : null),
    [result, cropped, image],
  );
  return (
    <li className={styles.tile}>
      <button type="button" className={styles.open} onClick={onOpen} aria-label={`Open ${meta.name}`}>
        <div className={styles.picture} style={{ aspectRatio: `${image.width} / ${image.height}` }}>
          {data && result ? (
            <ImageCanvas data={data} width={image.width} height={image.height} display={result.display} label={`${meta.name} result`} zoom="fit" />
          ) : (
            <span className={styles.wait}>{state?.status === 'error' ? state.message : 'Processing…'}</span>
          )}
        </div>
        <span className={styles.name}>{meta.name}</span>
        <span className={styles.summary}>{meta.summary}</span>
      </button>
      <dl className={styles.effects}>
        <dt>Noise</dt><dd>{meta.effects.noise}</dd>
        <dt>Detail</dt><dd>{meta.effects.detail}</dd>
        <dt>Edges</dt><dd>{meta.effects.edges}</dd>
      </dl>
      {cropped && <p className={styles.crop}>Centre crop at actual size, so the pixels are visible.</p>}
    </li>
  );
}

export function Gallery({ family, image, border, onOpen, note }: { family: string; image: GrayImage; border: BorderMode; onOpen(id: string): void; note?: string }) {
  const metas = useMemo(() => methodsInFamily(family), [family]);
  const tiles = useGallery(image, metas, border);
  return (
    <section aria-labelledby="gallery-title">
      <h2 id="gallery-title">{familyLabels[family] ?? family}</h2>
      <p className={styles.intro}>Every method in this family applied to your image with its default settings. Choose one to see it large and change its settings.</p>
      {note && <p className={styles.intro} role="note">{note}</p>}
      <ul className={styles.grid}>
        <li className={styles.tile}>
          <div className={styles.open}>
            <div className={styles.picture} style={{ aspectRatio: `${image.width} / ${image.height}` }}>
              <ImageCanvas data={image.data} width={image.width} height={image.height} label="Original image" zoom="fit" />
            </div>
            <span className={styles.name}>Input</span>
            <span className={styles.summary}>The image the methods below are applied to.</span>
          </div>
        </li>
        {metas.map((m) => <Tile key={m.id} meta={m} state={tiles[m.id]} image={image} onOpen={() => onOpen(m.id)} />)}
      </ul>
    </section>
  );
}
