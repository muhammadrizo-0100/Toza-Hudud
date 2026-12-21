import { extname } from 'node:path';
import { SAFE_IMAGE_EXTENSIONS } from './image-types';

type HeaderTarget = { setHeader(name: string, value: string): unknown };

/**
 * Headers for files served from /uploads. They are user-supplied, so they must
 * never run as a page of this origin: no content sniffing, a CSP that forbids
 * scripts, and anything that is not a known image type is sent as a download.
 */
export function applyUploadHeaders(res: HeaderTarget, filePath: string): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  if (!SAFE_IMAGE_EXTENSIONS.has(extname(filePath).toLowerCase())) {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment');
  }
}
