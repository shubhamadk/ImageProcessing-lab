import { grayBytesToRgba } from '../core/display';

/** Save displayed gray bytes as a PNG. */
export function downloadGrayPng(bytes: Uint8ClampedArray, width: number, height: number, filename: string): void {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(new ImageData(grayBytesToRgba(bytes) as ImageDataArray, width, height), 0, 0);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
