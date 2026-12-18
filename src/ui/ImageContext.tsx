import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { LoadedImage } from '../core/image';
import { sampleUrl, type Sample } from '../data/samples';
import { ImageLoadError, decodeImage } from './loadImage';

export interface ImageState {
  image: LoadedImage | null;
  loading: boolean;
  error: string | null;
  loadFile(file: File): Promise<boolean>;
  loadSample(sample: Sample): Promise<boolean>;
}

export const ImageContext = createContext<ImageState | null>(null);

export function ImageProvider({ children }: { children: ReactNode }) {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (work: () => Promise<LoadedImage>): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      setImage(await work());
      return true;
    } catch (e) {
      setError(e instanceof ImageLoadError ? e.message : 'The image could not be loaded.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<ImageState>(
    () => ({
      image,
      loading,
      error,
      loadFile: (file) => run(() => decodeImage(file, file.name, 'upload')),
      loadSample: (sample) =>
        run(async () => {
          const res = await fetch(sampleUrl(sample));
          if (!res.ok) throw new ImageLoadError('The sample image could not be downloaded.');
          return decodeImage(await res.blob(), sample.title, 'sample');
        }),
    }),
    [image, loading, error, run],
  );
  return <ImageContext.Provider value={value}>{children}</ImageContext.Provider>;
}

export function useImage(): ImageState {
  const v = useContext(ImageContext);
  if (!v) throw new Error('useImage must be used inside ImageProvider');
  return v;
}
