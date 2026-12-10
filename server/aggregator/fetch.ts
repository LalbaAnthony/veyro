import type { ConditionalHeaders, FetchOutcome, FetchPolicy } from '../types/aggregator';
import { readBodyChunks } from '../validation/http';

// Fetch policy of the aggregator (docs/architecture.md, "Collecting a source", step 3; AGG-02).

export const FETCH_TIMEOUT_MS = 15_000;
export const MAX_REDIRECTS = 5;
export const MAX_BODY_BYTES = 5 * 1024 * 1024;

export function defaultFetchPolicy(publicUrl: string): FetchPolicy {
  return {
    userAgent: `VeyroBot/1.0 (+${publicUrl})`,
    timeoutMs: FETCH_TIMEOUT_MS,
    maxRedirects: MAX_REDIRECTS,
    maxBodyBytes: MAX_BODY_BYTES,
    allowedProtocols: ['https:'],
  };
}

const ACCEPT = 'application/rss+xml, application/atom+xml, application/json;q=0.9, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.1';
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);

export class FetchError extends Error {
  override readonly name = 'FetchError';
}

function assertAllowed(url: URL, policy: FetchPolicy): void {
  if (!policy.allowedProtocols.includes(url.protocol)) {
    throw new FetchError(`Refused ${url.protocol} URL ${url.href}: only ${policy.allowedProtocols.join(', ')} is allowed.`);
  }
}

// Retry-After as a delay in milliseconds, from a number of seconds or an HTTP date; null when absent
// or unreadable.
export function parseRetryAfter(value: string | null, now: Date): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  // Every HTTP date format starts with the day name; Date.parse alone also reads "-5" as a year.
  const date = /^[A-Za-z]{3}/.test(trimmed) ? Date.parse(trimmed) : Number.NaN;
  return Number.isNaN(date) ? null : Math.max(0, date - now.getTime());
}

async function readBody(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length') ?? Number.NaN);
  if (declared > maxBytes) {
    await response.body?.cancel();
    throw new FetchError(`Body of ${declared} bytes exceeds the limit of ${maxBytes} bytes.`);
  }
  if (response.body === null) {
    return new Uint8Array();
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of readBodyChunks(response.body)) {
    size += chunk.byteLength;
    if (size > maxBytes) {
      break;
    }
    chunks.push(chunk);
  }
  if (size > maxBytes) {
    await response.body.cancel();
    throw new FetchError(`Body exceeds the limit of ${maxBytes} bytes.`);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

// The charset of the Content-Type header, else the encoding of the XML declaration, else UTF-8.
function decodeBody(bytes: Uint8Array, contentType: string | null): string {
  const declaration = new TextDecoder('latin1').decode(bytes.subarray(0, 200));
  const label =
    /charset=["']?([^;"'\s]+)/i.exec(contentType ?? '')?.[1] ??
    /^\s*<\?xml[^>]*\bencoding=["']([^"']+)["']/i.exec(declaration)?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(label).decode(bytes);
  } catch (error) {
    if (error instanceof RangeError) {
      throw new FetchError(`Unsupported charset "${label}".`, { cause: error });
    }
    throw error;
  }
}

async function request(url: URL, conditional: ConditionalHeaders, policy: FetchPolicy, signal: AbortSignal): Promise<FetchOutcome> {
  const headers = new Headers({ 'user-agent': policy.userAgent, accept: ACCEPT });
  if (conditional.etag !== null) {
    headers.set('if-none-match', conditional.etag);
  }
  if (conditional.lastModified !== null) {
    headers.set('if-modified-since', conditional.lastModified);
  }

  let current = url;
  for (let redirects = 0; ; redirects += 1) {
    assertAllowed(current, policy);
    const response = await fetch(current, { headers, redirect: 'manual', signal });

    if (REDIRECT_STATUSES.has(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (location === null) {
        throw new FetchError(`HTTP ${response.status} without a Location header.`);
      }
      if (redirects === policy.maxRedirects) {
        throw new FetchError(`More than ${policy.maxRedirects} redirects.`);
      }
      current = new URL(location, current);
      continue;
    }

    const etag = response.headers.get('etag');
    const lastModified = response.headers.get('last-modified');
    if (response.status === 304) {
      await response.body?.cancel();
      return { kind: 'not_modified', etag: etag ?? conditional.etag, lastModified: lastModified ?? conditional.lastModified };
    }
    if (response.status === 429 || response.status === 503) {
      const delayMs = parseRetryAfter(response.headers.get('retry-after'), new Date());
      if (delayMs !== null) {
        await response.body?.cancel();
        return { kind: 'retry_after', status: response.status, delayMs };
      }
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new FetchError(`HTTP ${response.status}.`);
    }
    const body = decodeBody(await readBody(response, policy.maxBodyBytes), response.headers.get('content-type'));
    return { kind: 'ok', body, url: current.href, etag, lastModified };
  }
}

// GET with conditional headers, manual redirects within the allowed protocols, and one timeout for
// the whole exchange, body included. Errors are FetchError; HTTP 429 and 503 with Retry-After are
// outcomes.
export async function fetchFeed(url: string, conditional: ConditionalHeaders, policy: FetchPolicy): Promise<FetchOutcome> {
  const signal = AbortSignal.timeout(policy.timeoutMs);
  try {
    return await request(new URL(url), conditional, policy, signal);
  } catch (error) {
    if (signal.aborted) {
      throw new FetchError(`Timed out after ${policy.timeoutMs} ms.`, { cause: error });
    }
    if (error instanceof FetchError) {
      throw error;
    }
    throw new FetchError(error instanceof Error ? error.message : 'Request failed.', { cause: error });
  }
}
