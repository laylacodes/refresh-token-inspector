/**
 * Display-only JWT decoding. No signature verification — this runs in the
 * browser purely so we can render claims on screen. Never make an authorization
 * decision from this.
 */

export type AccessTokenClaims = {
  iss?: string;
  sub?: string;
  aud?: string | string[];
  iat?: number;
  exp?: number;
  scope?: string;
  azp?: string;
  [claim: string]: unknown;
};

function decodeSegment(segment: string): unknown {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * Returns the claims of a JWT access token, or `null` if the token is opaque.
 *
 * Auth0 only issues a JWT when you request a custom API audience. Without
 * `AUTH0_AUDIENCE` set you get an opaque token and there is nothing to decode —
 * which is worth showing on camera at least once.
 */
export function decodeAccessToken(token: string): AccessTokenClaims | null {
  const segments = token.split(".");
  if (segments.length !== 3) return null;

  try {
    return decodeSegment(segments[1]) as AccessTokenClaims;
  } catch {
    return null;
  }
}

/** First and last few characters of a token — enough to see it change, useless to steal. */
export function fingerprint(token: string): string {
  if (token.length <= 14) return token;
  return `${token.slice(0, 6)}…${token.slice(-6)}`;
}
