import { computeConstrainedDimensions, detectIsColor, rgbaToGrayscale } from './image.ts';
import type { SampleImageMeta, WorkingImage } from './types.ts';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_WORKING_DIMENSION = 1024;
export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const SUPPORTED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

export class ImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageUploadError';
  }
}

/**
 * Validates file type and byte size before decoding in the browser.
 */
export function validateUploadFile(file: Pick<File, 'name' | 'type' | 'size'>): void {
  if (file.size <= 0) {
    throw new ImageUploadError('The selected file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new ImageUploadError(
      `File is too large (${mb} MB). Please choose a PNG, JPEG, or WebP image under 25 MB.`,
    );
  }
  const hasValidMime = file.type ? SUPPORTED_IMAGE_MIME_TYPES.has(file.type) : false;
  const hasValidExt = SUPPORTED_EXTENSIONS.test(file.name);
  if (!hasValidMime && !hasValidExt) {
    throw new ImageUploadError(
      'Unsupported file format. Please upload a PNG, JPEG, or WebP image.',
    );
  }
}

/**
 * Decodes a user-uploaded File in the browser, resizes if longest side > 1024px,
 * and produces a WorkingImage without sending any data over the network.
 */
export async function loadUploadedImage(file: File): Promise<WorkingImage> {
  validateUploadFile(file);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await decodeHtmlImage(objectUrl);
    return imageElementToWorkingImage(img, {
      id: `upload-${Date.now()}`,
      name: file.name,
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Loads one of the curated sample images from `public/samples/`.
 */
export async function loadSampleImage(sample: SampleImageMeta): Promise<WorkingImage> {
  const img = await decodeHtmlImage(sample.url);
  return imageElementToWorkingImage(img, {
    id: `sample-${sample.id}`,
    name: sample.title,
    sourceNote: `${sample.license} — ${sample.source}`,
  });
}

function decodeHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new ImageUploadError('The image has zero dimensions or could not be decoded.'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      reject(
        new ImageUploadError(
          'Could not decode this file as an image. It may be corrupted or in an unsupported format.',
        ),
      );
    };
    img.src = src;
  });
}

function imageElementToWorkingImage(
  img: HTMLImageElement,
  meta: { id: string; name: string; sourceNote?: string },
): WorkingImage {
  const originalWidth = img.naturalWidth;
  const originalHeight = img.naturalHeight;
  const { width, height, resized } = computeConstrainedDimensions(
    originalWidth,
    originalHeight,
    MAX_WORKING_DIMENSION,
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new ImageUploadError('Your browser could not create a 2D canvas context.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const rgba = new Uint8ClampedArray(imageData.data);
  const gray = rgbaToGrayscale(rgba, width, height);
  const isColor = detectIsColor(rgba);

  return {
    id: meta.id,
    name: meta.name,
    width,
    height,
    originalWidth,
    originalHeight,
    wasResized: resized,
    isColor,
    rgba,
    gray,
    sourceNote: meta.sourceNote,
  };
}
