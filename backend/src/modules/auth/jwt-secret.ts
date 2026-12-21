import { createHash, randomBytes } from 'node:crypto';

/**
 * SHA-256 of the secret that used to be hard-coded in this repository. Anyone who
 * can read the repository can sign a SuperAdmin token with it, so a deployment
 * that still uses it must rotate it. Only the hash is kept here.
 */
const PUBLISHED_DEFAULT_SHA256 = '255333d6e4904700b966075421a8583f1d14a1863a2c7abc151ebb590bf3dcd0';

let developmentSecret: string | null = null;

/**
 * The one place that decides the JWT signing secret (the module signs with it and
 * the guard verifies with it, so both must call this).
 * - JWT_SECRET set: used. A warning is logged if it is the old published value.
 * - Not set in production: refuse to start rather than sign with a guessable key.
 * - Not set elsewhere: a random secret for this process (tokens reset on restart).
 */
export function resolveJwtSecret(
  env: { JWT_SECRET?: string; NODE_ENV?: string },
  warn?: (message: string) => void
): string {
  const configured = String(env.JWT_SECRET ?? '').trim();
  if (configured) {
    if (warn && createHash('sha256').update(configured).digest('hex') === PUBLISHED_DEFAULT_SHA256) {
      warn('JWT_SECRET is the value that was published in the repository. Replace it with a new random secret.');
    }
    return configured;
  }

  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  developmentSecret ??= randomBytes(48).toString('hex');
  return developmentSecret;
}
