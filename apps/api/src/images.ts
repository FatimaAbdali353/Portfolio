import type { UploadMime } from '@portfolio/types';
import sharp from 'sharp';

const MAX_PIXELS = 50_000_000;

/** Detects the real file type from its first bytes; the filename and declared type are never trusted. */
export function sniffMime(bytes: Uint8Array): UploadMime | null {
  const at = (i: number) => bytes[i];
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'image/png';
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'image/jpeg';
  if (
    at(0) === 0x52 &&
    at(1) === 0x49 &&
    at(2) === 0x46 &&
    at(3) === 0x46 &&
    at(8) === 0x57 &&
    at(9) === 0x45 &&
    at(10) === 0x42 &&
    at(11) === 0x50
  ) {
    return 'image/webp';
  }
  if (at(0) === 0x25 && at(1) === 0x50 && at(2) === 0x44 && at(3) === 0x46 && at(4) === 0x2d) {
    return 'application/pdf';
  }
  return null;
}

export interface Previews {
  preview: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}

/**
 * Builds the two public copies. Re-encoding to WebP drops all metadata (EXIF/GPS), applies the
 * camera rotation first, and never enlarges. Throws if the image is corrupt or too large.
 */
export async function makePreviews(original: Buffer, maxWidth: number): Promise<Previews> {
  const base = () => sharp(original, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
  const large = await base()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await base()
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();
  return { preview: large.data, thumb, width: large.info.width, height: large.info.height };
}
