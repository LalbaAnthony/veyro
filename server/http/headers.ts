// Response headers of docs/architecture.md, "Security". nuxt.config.ts imports this module for its
// route rules: it must import nothing, because the Node tsconfig of the configuration files only
// resolves relative imports written with their extension.

// script-src also lists the hashes of the inline scripts of the shell, added when it is rendered
// (server/renderer/csp.ts).
export function contentSecurityPolicy(scriptHashes: readonly string[]): string {
  return [
    "default-src 'self'",
    ["script-src", "'self'", ...scriptHashes].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

export const SECURITY_HEADERS = {
  'content-security-policy': contentSecurityPolicy([]),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  // ABOUT-03, with public/robots.txt.
  'x-robots-tag': 'noindex, nofollow',
} as const;

// Route rules of Nitro, which sets their headers before any handler runs, the static assets
// included; the most specific rule wins. The versioned assets of /_nuxt/ get
// `public, max-age=31536000, immutable` from the rule Nitro derives from their public asset
// directory, which the static handler removes when the asset does not exist. The shell, sw.js, the
// manifest and every other public file are revalidated; the API is never stored.
export const ROUTE_RULES = {
  '/**': { headers: { ...SECURITY_HEADERS, 'cache-control': 'no-cache' } },
  '/api/**': { headers: { 'cache-control': 'no-store' } },
};
