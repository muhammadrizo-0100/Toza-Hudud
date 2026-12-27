import { randomBytes } from 'node:crypto';

const MIN_LENGTH = 12;

/**
 * Password of the SuperAdmin created on an empty database. There is no default:
 * a value written in this repository would let anyone who can read it sign in.
 * - INITIAL_ADMIN_PASSWORD set: used, if it is long enough.
 * - Not set in production: refuse to start.
 * - Not set elsewhere: a random one, which the caller prints once.
 */
export function resolveInitialAdminPassword(env: {
  INITIAL_ADMIN_PASSWORD?: string;
  NODE_ENV?: string;
}): { password: string; generated: boolean } {
  const configured = String(env.INITIAL_ADMIN_PASSWORD ?? '').trim();
  if (configured) {
    if (configured.length < MIN_LENGTH) {
      throw new Error(`INITIAL_ADMIN_PASSWORD must be at least ${MIN_LENGTH} characters`);
    }
    return { password: configured, generated: false };
  }

  if (env.NODE_ENV === 'production') {
    throw new Error('INITIAL_ADMIN_PASSWORD must be set to create the first account in production');
  }
  return { password: randomBytes(12).toString('base64url'), generated: true };
}
