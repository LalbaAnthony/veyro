import type { ArticleIdentity, NormalizedArticleUrl } from '../types/article';
import { bytesToBase64url } from './base64url';

const TRACKING_PARAMETERS = new Set(['fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref', 'ref_src']);

function parameterName(segment: string): string {
  return segment.split('=', 1)[0] ?? '';
}

// Parameter names are compared case-insensitively: `UTM_Source` is as much a tracking parameter as `utm_source`.
function isTrackingParameter(segment: string): boolean {
  const name = parameterName(segment).toLowerCase();
  return name.startsWith('utm_') || TRACKING_PARAMETERS.has(name);
}

// The query without tracking parameters, the others sorted by name. Segments are kept as the URL
// parser encoded them, so the cleaned URL still reaches the same page; parameters sharing a name
// keep their relative order.
function cleanQuery(search: string): string {
  const segments = search
    .replace(/^\?/, '')
    .split('&')
    .filter((segment) => segment !== '' && !isTrackingParameter(segment))
    .sort((left, right) => {
      const leftName = parameterName(left);
      const rightName = parameterName(right);
      return leftName < rightName ? -1 : leftName > rightName ? 1 : 0;
    });
  return segments.length === 0 ? '' : `?${segments.join('&')}`;
}

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw.trim());
  } catch (error) {
    if (error instanceof TypeError) {
      return null;
    }
    throw error;
  }
}

// Article identity, steps 1 to 3 (docs/architecture.md, "Article identity"). Returns null for an
// unparsable URL or a scheme other than http and https.
export function normalizeArticleUrl(raw: string): NormalizedArticleUrl | null {
  const parsed = parseUrl(raw);
  if (parsed === null || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
    return null;
  }
  parsed.hash = '';
  parsed.search = cleanQuery(parsed.search);

  // The URL parser already lowercases the host and drops the default port of the scheme.
  const host = parsed.hostname.replace(/^www\./, '');
  const port = parsed.port === '' ? '' : `:${parsed.port}`;
  const path = parsed.pathname.replace(/\/+$/, '') || '/';
  return { url: parsed.href, dedupKey: `${host}${port}${path}${parsed.search}` };
}

// Article identity, step 4: SHA-256 of the deduplication key, first 16 bytes in base64url (22 characters).
export async function articleIdFromKey(dedupKey: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dedupKey));
  return bytesToBase64url(new Uint8Array(digest, 0, 16));
}

export async function identifyArticleUrl(raw: string): Promise<ArticleIdentity | null> {
  const normalized = normalizeArticleUrl(raw);
  if (normalized === null) {
    return null;
  }
  return { id: await articleIdFromKey(normalized.dedupKey), url: normalized.url };
}
