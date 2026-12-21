const PRIVATE_NETWORK = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/;

function hostnameOf(origin: string): string | null {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Hosts used while developing: localhost, a private network or a quick tunnel. */
export function isDevelopmentOrigin(origin: string): boolean {
  const host = hostnameOf(origin);
  if (!host) return false;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.trycloudflare.com') ||
    PRIVATE_NETWORK.test(host)
  );
}

/**
 * - No Origin header (server-to-server, curl, mobile apps): allowed.
 * - ALLOWED_ORIGINS not configured: open, as before, so existing setups keep working.
 * - ALLOWED_ORIGINS configured: only those origins, plus development hosts outside
 *   production. Hosts are compared as parsed hostnames, so `localhost.evil.com` or
 *   `evil-trycloudflare.com` no longer pass a substring test.
 */
export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: readonly string[],
  isProduction: boolean
): boolean {
  if (!origin) return true;
  if (allowedOrigins.length === 0) return true;
  if (allowedOrigins.includes(origin)) return true;
  return !isProduction && isDevelopmentOrigin(origin);
}
