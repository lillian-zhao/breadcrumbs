import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type Size = { width: number; height: number };

/** A local image file and its pixel size. */
export type EditableImage = Size & { uri: string };

/** Pinch/drag state of the cropper: zoom on top of the cover fit, and offset from centered, in frame points. */
export type CropTransform = { scale: number; translateX: number; translateY: number };

export type CropRect = { originX: number; originY: number; width: number; height: number };

export const MAX_ZOOM = 5;

/** Scale that makes the image just cover the frame (like `contentFit="cover"`). */
export function coverScale(image: Size, frame: Size): number {
  'worklet';
  return Math.max(frame.width / image.width, frame.height / image.height);
}

/** Largest offset (in frame points) that still keeps the frame fully covered by the image. */
export function maxTranslate(image: Size, frame: Size, scale: number): { x: number; y: number } {
  'worklet';
  const k = coverScale(image, frame) * scale;
  return {
    x: Math.max(0, (image.width * k - frame.width) / 2),
    y: Math.max(0, (image.height * k - frame.height) / 2),
  };
}

export function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

/** The part of the image (in image pixels) that is visible inside the frame. */
export function cropRectFor(image: Size, frame: Size, transform: CropTransform): CropRect {
  const k = coverScale(image, frame) * transform.scale;
  const width = Math.min(image.width, Math.round(frame.width / k));
  const height = Math.min(image.height, Math.round(frame.height / k));
  const left = (image.width * k - frame.width) / 2 - transform.translateX;
  const top = (image.height * k - frame.height) / 2 - transform.translateY;
  return {
    originX: clamp(Math.round(left / k), 0, image.width - width),
    originY: clamp(Math.round(top / k), 0, image.height - height),
    width,
    height,
  };
}

/** Rotate a local image clockwise by `degrees` (negative = counter-clockwise). Saved near-lossless for further edits. */
export async function rotateImage(uri: string, degrees: number): Promise<EditableImage> {
  const rendered = await ImageManipulator.manipulate(uri).rotate(degrees).renderAsync();
  const { uri: out, width, height } = await rendered.saveAsync({ compress: 1, format: SaveFormat.JPEG });
  return { uri: out, width, height };
}

/** Apply an optional crop and save the final JPEG at the given quality. */
export async function exportImage(uri: string, crop: CropRect | null, compress: number): Promise<EditableImage> {
  const context = ImageManipulator.manipulate(uri);
  if (crop) context.crop(crop);
  const rendered = await context.renderAsync();
  const { uri: out, width, height } = await rendered.saveAsync({ compress, format: SaveFormat.JPEG });
  return { uri: out, width, height };
}
