import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { SAMPLE_IMAGES } from '../core/samples.ts';
import type { BorderMode, ColorMode, SampleImageMeta, WorkingImage } from '../core/types.ts';
import { loadSampleImage, loadUploadedImage } from '../core/upload.ts';

export type Theme = 'light' | 'dark';

interface LabContextValue {
  readonly theme: Theme;
  readonly toggleTheme: () => void;
  readonly workingImage: WorkingImage | null;
  readonly isLoadingImage: boolean;
  readonly imageError: string | null;
  readonly imageNotice: string | null;
  readonly selectedSampleId: string | null;
  readonly borderMode: BorderMode;
  readonly setBorderMode: (mode: BorderMode) => void;
  readonly colorMode: ColorMode;
  readonly setColorMode: (mode: ColorMode) => void;
  readonly selectSample: (sample: SampleImageMeta) => Promise<void>;
  readonly uploadFile: (file: File) => Promise<void>;
  readonly clearImageError: () => void;
}

const LabContext = createContext<LabContextValue | null>(null);

function readInitialTheme(): Theme {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === 'dark' || attr === 'light') {
      return attr;
    }
  }
  return 'light';
}

export function LabProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [workingImage, setWorkingImage] = useState<WorkingImage | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState<boolean>(true);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [borderMode, setBorderMode] = useState<BorderMode>('reflect101');
  const [colorMode, setColorMode] = useState<ColorMode>('grayscale');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('ip-lab-theme', theme);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const selectSample = useCallback(async (sample: SampleImageMeta) => {
    setIsLoadingImage(true);
    setImageError(null);
    setImageNotice(null);
    try {
      const loaded = await loadSampleImage(sample);
      setWorkingImage(loaded);
      setSelectedSampleId(sample.id);
      setImageNotice(null);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Failed to load sample image.');
    } finally {
      setIsLoadingImage(false);
    }
  }, []);

  const uploadFile = useCallback(async (file: File) => {
    setIsLoadingImage(true);
    setImageError(null);
    setImageNotice(null);
    try {
      const loaded = await loadUploadedImage(file);
      setWorkingImage(loaded);
      setSelectedSampleId(null);
      if (loaded.wasResized) {
        setImageNotice(
          `Uploaded image resized from ${loaded.originalWidth} × ${loaded.originalHeight} to ${loaded.width} × ${loaded.height} (max 1024 px on longest side) for browser processing. Your file never leaves this device.`,
        );
      } else {
        setImageNotice(
          `Loaded "${loaded.name}" at ${loaded.width} × ${loaded.height}. Processing stays strictly in your browser.`,
        );
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Failed to open image file.');
    } finally {
      setIsLoadingImage(false);
    }
  }, []);

  const clearImageError = useCallback(() => {
    setImageError(null);
  }, []);

  // Load default sample image on initial mount
  useEffect(() => {
    const first = SAMPLE_IMAGES[0];
    if (first) {
      void selectSample(first);
    } else {
      setIsLoadingImage(false);
    }
  }, [selectSample]);

  return (
    <LabContext.Provider
      value={{
        theme,
        toggleTheme,
        workingImage,
        isLoadingImage,
        imageError,
        imageNotice,
        selectedSampleId,
        borderMode,
        setBorderMode,
        colorMode,
        setColorMode,
        selectSample,
        uploadFile,
        clearImageError,
      }}
    >
      {children}
    </LabContext.Provider>
  );
}

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) {
    throw new Error('useLab must be used inside LabProvider.');
  }
  return ctx;
}
