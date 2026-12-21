/**
 * Image types accepted for upload, and the extension each is stored with. The
 * extension comes from the checked type and never from the client's file name,
 * so an upload cannot end up as `.html` or `.svg`. SVG is deliberately missing:
 * it can carry scripts.
 */
export const IMAGE_EXTENSION_BY_MIME: Readonly<Record<string, string>> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/avif': '.avif'
};

export function imageExtensionForMime(mimetype: unknown): string | null {
  return IMAGE_EXTENSION_BY_MIME[String(mimetype ?? '').toLowerCase()] ?? null;
}

/** Extensions that may be shown inline from /uploads (includes older spellings). */
export const SAFE_IMAGE_EXTENSIONS: ReadonlySet<string> = new Set([
  ...Object.values(IMAGE_EXTENSION_BY_MIME),
  '.jpeg',
  '.jpe',
  '.jfif',
  '.bmp'
]);
