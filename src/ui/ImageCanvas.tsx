import { useEffect, useMemo, useRef } from 'react';
import { grayBytesToRgba, toBytes, type DisplayMode } from '../core/display';

interface Props {
  /** Gray float data, or ... */
  data?: Float32Array;
  /** ... ready-made RGBA pixels (used for colour pictures). */
  rgba?: Uint8ClampedArray;
  width: number;
  height: number;
  display?: DisplayMode;
  label: string;
  /** 'fit' scales to the container; a number is an exact pixel multiple. */
  zoom: 'fit' | number;
  className?: string;
}

/** Draws an image on a canvas. Pixels are shown as blocks, never smoothed. */
export function ImageCanvas({ data, rgba, width, height, display = 'clip', label, zoom, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pixels = useMemo(() => rgba ?? (data ? grayBytesToRgba(toBytes(data, display)) : null), [rgba, data, display]);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !pixels) return;
    ctx.putImageData(new ImageData(pixels as ImageDataArray, width, height), 0, 0);
  }, [pixels, width, height]);

  const style = zoom === 'fit' ? { width: '100%', height: 'auto' } : { width: width * zoom, height: height * zoom };
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className={className}
      style={{ ...style, imageRendering: 'pixelated', display: 'block' }}
    />
  );
}
