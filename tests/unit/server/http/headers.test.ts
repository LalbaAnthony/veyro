import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, ROUTE_RULES, SECURITY_HEADERS } from '../../../../server/http/headers';

// The policy of docs/architecture.md, "Security".
const POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

describe('contentSecurityPolicy (NFR-03)', () => {
  it('allows the resources of Veyro only', () => {
    expect(contentSecurityPolicy([])).toBe(POLICY);
  });

  it('adds the hash sources to script-src', () => {
    expect(contentSecurityPolicy(["'sha256-a'", "'sha256-b'"])).toBe(
      POLICY.replace("script-src 'self'", "script-src 'self' 'sha256-a' 'sha256-b'"),
    );
  });
});

describe('ROUTE_RULES (NFR-03, ABOUT-03)', () => {
  it('sets the security headers on every response', () => {
    expect(SECURITY_HEADERS).toEqual({
      'content-security-policy': POLICY,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      'x-robots-tag': 'noindex, nofollow',
    });
    expect(ROUTE_RULES['/**'].headers).toEqual({ ...SECURITY_HEADERS, 'cache-control': 'no-cache' });
  });

  it('never lets the API responses be stored', () => {
    expect(ROUTE_RULES['/api/**'].headers).toEqual({ 'cache-control': 'no-store' });
  });
});
