import { hasColor } from '../core/color';
import { rgbaToGray, type LoadedImage } from '../core/image';
import { MAX_DECODED_PIXELS, MAX_SIDE, fitWithin, validateFile } from '../core/loading';

export class ImageLoadError extends Error {}

/** Decode a file, scale it to at most 1024 px on the longest side, and make the grayscale working copy. */
export async function decodeImage(file: Blob, name: string, source: LoadedImage['source']): Promise<LoadedImage> {
  const problem = validateFile(file);
  if (problem) throw new ImageLoadError(problem);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageLoadError('This file could not be read as an image. It may be damaged or not really a PNG, JPEG or WebP.');
  }
  try {
    if (bitmap.width * bitmap.height > MAX_DECODED_PIXELS) {
      throw new ImageLoadError('This image has more than 100 million pixels. Choose a smaller one.');
    }
    const fit = fitWithin(bitmap.width, bitmap.height, MAX_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = fit.width;
    canvas.height = fit.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new ImageLoadError('Your browser could not create a drawing surface for this image.');
    // Transparent areas are drawn on white.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, fit.width, fit.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, fit.width, fit.height);
    const rgba = ctx.getImageData(0, 0, fit.width, fit.height).data;
    return {
      name,
      source,
      width: fit.width,
      height: fit.height,
      originalWidth: bitmap.width,
      originalHeight: bitmap.height,
      resized: fit.scaled,
      isColor: hasColor(rgba),
      rgba,
      gray: rgbaToGray(rgba, fit.width, fit.height),
    };
  } finally {
    bitmap.close();
  }
}
