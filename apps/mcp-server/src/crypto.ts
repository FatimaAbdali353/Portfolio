import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** A random secret, safe to put in a URL. */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');

export const sha256Hex = (value: string): string =>
  createHash('sha256').update(value).digest('hex');

/** PKCE (S256): the challenge sent at the start must equal the hash of the verifier sent at the end. */
export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const computed = createHash('sha256').update(verifier).digest('base64url');
  const a = Buffer.from(computed);
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const pkceChallengeOf = (verifier: string): string =>
  createHash('sha256').update(verifier).digest('base64url');
