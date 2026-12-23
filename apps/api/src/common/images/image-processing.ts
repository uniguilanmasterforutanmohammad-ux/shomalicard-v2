import sharp from "sharp";

export interface WebpOptions {
  maxWidth?: number;
  quality?: number;
  animated?: boolean;
}

/**
 * Converts any supported uploaded image to WebP and downscales it to a
 * sensible maximum width without upscaling small images. Runs server-side so
 * the user never has to wait for or configure anything.
 */
export async function convertToWebp(
  buffer: Buffer,
  options: WebpOptions = {},
): Promise<Buffer> {
  const { maxWidth = 1600, quality = 82, animated = false } = options;
  return sharp(buffer, { animated })
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toBuffer();
}
