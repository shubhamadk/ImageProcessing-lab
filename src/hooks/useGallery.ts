import { useEffect, useState } from 'react';
import type { BorderMode, GrayImage } from '../core/image';
import { defaultParams, type MethodMeta, type MethodResult } from '../methods/types';
import { JobCancelled } from '../workers/pool';
import { cancelProcessing, processImage } from '../workers/client';

export type TileState = { status: 'running' } | { status: 'done'; result: MethodResult } | { status: 'error'; message: string };

/** Runs every method of a family on the image with default settings. Tiles fill in as results arrive. */
export function useGallery(image: GrayImage | null, metas: MethodMeta[], border: BorderMode): Record<string, TileState> {
  const [tiles, setTiles] = useState<Record<string, TileState>>({});
  const ids = metas.map((m) => m.id).join(',');

  useEffect(() => {
    if (!image) return;
    let current = true;
    setTiles(Object.fromEntries(metas.map((m) => [m.id, { status: 'running' } as TileState])));
    for (const meta of metas) {
      processImage(`gallery:${meta.id}`, {
        methodId: meta.id,
        width: image.width,
        height: image.height,
        data: image.data.slice(),
        params: defaultParams(meta),
        border,
        levels: 256,
      })
        .then((result) => current && setTiles((t) => ({ ...t, [meta.id]: { status: 'done', result } })))
        .catch((e) => {
          if (!current || e instanceof JobCancelled) return;
          setTiles((t) => ({ ...t, [meta.id]: { status: 'error', message: e instanceof Error ? e.message : 'Processing failed' } }));
        });
    }
    return () => {
      current = false;
      for (const meta of metas) cancelProcessing(`gallery:${meta.id}`);
    };
    // metas is covered by ids
  }, [image, ids, border]); // eslint-disable-line

  return tiles;
}
