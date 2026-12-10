import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectSources } from '../../../../server/aggregator/collect';
import { FetchError } from '../../../../server/aggregator/fetch';
import { articles, sourceStates } from '../../../../server/db/schema';
import { endpointAt, REGISTRY } from '../../../../server/sources/registry';
import type { ConditionalHeaders, FetchOutcome, RegistryEntry } from '../../../../server/types/aggregator';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const HOUR = 60 * 60 * 1000;
// The fixtures were recorded on 2026-12-10.
const NOW = new Date('2026-12-11T00:00:00.000Z');

function entryOf(sourceId: string): RegistryEntry {
  const entry = REGISTRY.find((candidate) => candidate.sourceId === sourceId);
  if (entry === undefined) {
    throw new Error(`${sourceId} is not in the registry`);
  }
  return entry;
}

const JDH = entryOf('journal-du-hacker');
const LINUXFR = entryOf('linuxfr');
const SOURCES = [JDH, LINUXFR];
const JDH_URL = endpointAt(JDH, NOW);
const LINUXFR_URL = endpointAt(LINUXFR, NOW);

function fixture(entry: RegistryEntry): string {
  const extension = entry.adapter === 'rss' || entry.adapter === 'atom' ? 'xml' : 'json';
  return readFileSync(new URL(`../../../fixtures/sources/${entry.sourceId}.${extension}`, import.meta.url), 'utf8');
}

function ok(entry: RegistryEntry, etag: string): FetchOutcome {
  return { kind: 'ok', body: fixture(entry), url: endpointAt(entry, NOW), etag, lastModified: null };
}

// A fake network: one answer per endpoint, and the conditional headers of every request.
let answers = new Map<string, () => FetchOutcome>();
const requests: { url: string; conditional: ConditionalHeaders }[] = [];

function deps(now: Date) {
  return {
    db,
    now: () => now,
    fetch: (url: string, conditional: ConditionalHeaders): Promise<FetchOutcome> => {
      requests.push({ url, conditional });
      const answer = answers.get(url);
      return answer === undefined ? Promise.reject(new FetchError(`No answer for ${url}`)) : Promise.resolve(answer());
    },
  };
}

async function stateOf(entry: RegistryEntry) {
  const [state] = await db.select().from(sourceStates).where(eq(sourceStates.sourceId, entry.sourceId));
  return state;
}

afterAll(() => connection.close());
beforeEach(async () => {
  await resetTestDatabase(db);
  answers = new Map();
  requests.length = 0;
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('collectSources', () => {
  it('stores the articles and the validators of every due source (AGG-01)', async () => {
    answers.set(JDH_URL, () => ok(JDH, '"jdh-1"'));
    answers.set(LINUXFR_URL, () => ok(LINUXFR, '"linuxfr-1"'));

    const reports = await collectSources(deps(NOW), SOURCES);

    expect(reports.map((report) => [report.sourceId, report.status]).toSorted()).toEqual([
      ['journal-du-hacker', 'ok'],
      ['linuxfr', 'ok'],
    ]);
    // One LinuxFr news item is also shared on Journal du Hacker: the first source collected keeps it (ART-03).
    expect(await db.$count(articles)).toBe(25 + 15 - 1);
    expect(reports.reduce((total, report) => total + report.inserted, 0)).toBe(39);
    expect(await stateOf(JDH)).toMatchObject({
      lastAttemptAt: NOW,
      lastSuccessAt: NOW,
      nextAllowedAt: new Date(NOW.getTime() + HOUR),
      etag: '"jdh-1"',
      consecutiveFailures: 0,
      lastError: null,
    });
  });

  it('logs one JSON line per source', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    answers.set(JDH_URL, () => ok(JDH, '"jdh-1"'));

    await collectSources(deps(NOW), [JDH]);

    expect(log).toHaveBeenCalledOnce();
    const line = String(log.mock.calls[0]?.[0]);
    expect(line).toMatch(/^\{"level":"info","msg":"Source collected","sourceId":"journal-du-hacker","status":"ok","fetched":25,"inserted":25,"skipped":0,"durationMs":\d+,"error":null,"time":"[^"]+"\}$/);
  });

  it('sends conditional requests on the next run and counts duplicates as skipped (AGG-02, ART-03)', async () => {
    answers.set(JDH_URL, () => ok(JDH, '"jdh-1"'));
    await collectSources(deps(NOW), [JDH]);

    answers.set(JDH_URL, () => ok(JDH, '"jdh-2"'));
    const [changed] = await collectSources(deps(new Date(NOW.getTime() + HOUR)), [JDH]);
    expect(changed).toMatchObject({ status: 'ok', fetched: 25, inserted: 0, skipped: 25 });

    answers.set(JDH_URL, () => ({ kind: 'not_modified', etag: '"jdh-2"', lastModified: null }));
    const later = new Date(NOW.getTime() + 2 * HOUR);
    const [unchanged] = await collectSources(deps(later), [JDH]);

    expect(requests.map((request) => request.conditional.etag)).toEqual([null, '"jdh-1"', '"jdh-2"']);
    expect(unchanged).toMatchObject({ status: 'not_modified', fetched: 0, inserted: 0 });
    expect(await stateOf(JDH)).toMatchObject({ lastSuccessAt: later, nextAllowedAt: new Date(later.getTime() + HOUR) });
  });

  it('does not poll a source before its minimum interval (AGG-02)', async () => {
    answers.set(JDH_URL, () => ok(JDH, '"jdh-1"'));
    await collectSources(deps(NOW), [JDH]);

    const reports = await collectSources(deps(new Date(NOW.getTime() + HOUR / 2)), [JDH]);

    expect(reports).toEqual([]);
    expect(requests).toHaveLength(1);
  });

  it('keeps collecting the other sources when one fails, and backs the failing one off (AGG-04)', async () => {
    answers.set(JDH_URL, () => ok(JDH, '"jdh-1"'));
    answers.set(LINUXFR_URL, () => {
      throw new FetchError('Timed out after 15000 ms.');
    });

    const reports = await collectSources(deps(NOW), SOURCES);

    expect(reports.find((report) => report.sourceId === 'linuxfr')).toMatchObject({ status: 'failed', error: 'Timed out after 15000 ms.' });
    expect(reports.find((report) => report.sourceId === 'journal-du-hacker')).toMatchObject({ status: 'ok', inserted: 25 });
    expect(await stateOf(LINUXFR)).toMatchObject({
      consecutiveFailures: 1,
      nextAllowedAt: new Date(NOW.getTime() + 2 * HOUR),
      lastError: 'Timed out after 15000 ms.',
      lastSuccessAt: null,
    });
  });

  it('fails a source whose body is invalid, keeping its validators', async () => {
    answers.set(LINUXFR_URL, () => ok(LINUXFR, '"linuxfr-1"'));
    await collectSources(deps(NOW), [LINUXFR]);

    answers.set(LINUXFR_URL, () => ({ kind: 'ok', body: '<html>maintenance</html>', url: LINUXFR_URL, etag: '"broken"', lastModified: null }));
    const [report] = await collectSources(deps(new Date(NOW.getTime() + HOUR)), [LINUXFR]);

    expect(report).toMatchObject({ status: 'failed', error: 'Not an Atom 1.0 document: <feed> is missing.' });
    expect(await stateOf(LINUXFR)).toMatchObject({ etag: '"linuxfr-1"', consecutiveFailures: 1 });
  });

  it('defers a source that answers with Retry-After (AGG-02)', async () => {
    answers.set(JDH_URL, () => ({ kind: 'retry_after', status: 429, delayMs: 3 * HOUR }));

    const [report] = await collectSources(deps(NOW), [JDH]);

    expect(report).toMatchObject({ status: 'deferred', fetched: 0 });
    expect(await stateOf(JDH)).toMatchObject({
      nextAllowedAt: new Date(NOW.getTime() + 3 * HOUR),
      consecutiveFailures: 0,
      lastError: 'HTTP 429 with Retry-After',
    });
  });

  it('requests the Hacker News stories of the 72 hours before the collection (SRC-02)', async () => {
    const hackerNews = entryOf('hacker-news');
    const later = new Date(NOW.getTime() + HOUR);
    const url = endpointAt(hackerNews, later);
    answers.set(url, () => ({ kind: 'ok', body: fixture(hackerNews), url, etag: null, lastModified: null }));

    const [report] = await collectSources(deps(later), [hackerNews]);

    expect(requests.map((request) => request.url)).toEqual([url]);
    expect(report).toMatchObject({ status: 'ok', error: null });
    expect(report?.inserted).toBeGreaterThan(0);
  });
});
