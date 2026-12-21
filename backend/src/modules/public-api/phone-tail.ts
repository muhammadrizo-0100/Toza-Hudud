const TAIL_LENGTH = 9;

/**
 * Last 9 digits of a phone number (the national part of an Uzbek number), or null
 * when fewer digits were given. Used to match a phone however it was formatted.
 */
export function phoneTail(raw: unknown): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= TAIL_LENGTH ? digits.slice(-TAIL_LENGTH) : null;
}
