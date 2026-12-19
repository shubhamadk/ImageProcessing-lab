import { useEffect, useRef } from 'react';
import { grayToRgba } from '../core/image.ts';
import styles from './ImageCanvas.module.css';

interface ImageCanvasProps {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly channels: 1 | 4;
  readonly alt: string;
  readonly caption?: string;
  readonly zoom?: number;
}

export function ImageCanvas({
  data,
  width,
  height,
  channels,
  alt,
  caption,
  zoom = 1,
}: ImageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) {
      return;
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    const rgba = channels === 4 ? data : grayToRgba(data, width, height);
    const imgData = new ImageData(new Uint8ClampedArray(rgba), width, height);
    ctx.putImageData(imgData, 0, 0);
  }, [data, width, height, channels]);

  return (
    <figure className={styles.frame} style={{ margin: 0 }}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label={alt}
        style={
          zoom !== 1
            ? { width: `${Math.round(width * zoom)}px`, height: `${Math.round(height * zoom)}px` }
            : undefined
        }
      />
      {caption ? <figcaption className={styles.caption}>{caption}</figcaption> : null}
    </figure>
  );
}
