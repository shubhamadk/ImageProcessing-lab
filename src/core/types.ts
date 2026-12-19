export type BorderMode = 'reflect101' | 'zero' | 'replicate';

export type ColorMode = 'grayscale' | 'luminance';

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray; // length = width * height * 4
}

export interface GrayImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray; // length = width * height
}

export interface WorkingImage {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly originalWidth: number;
  readonly originalHeight: number;
  readonly wasResized: boolean;
  readonly isColor: boolean;
  readonly rgba: Uint8ClampedArray; // RGBA buffer at working resolution
  readonly gray: Uint8ClampedArray; // BT.601 grayscale buffer at working resolution
  readonly sourceNote?: string;
}

export interface SampleImageMeta {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly recommendedFor: string;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly isColor: boolean;
  readonly author: string;
  readonly license: string;
  readonly source: string;
}
