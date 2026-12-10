import { insertSourceArticles } from '../db/articles';
import { sourceStates } from '../db/schema';
import { endpointAt } from '../sources/registry';
import { log } from '../log';
import type {
  CollectionAttempt,
  CollectorDependencies,
  RegistryEntry,
  SourceReport,
  SourceState,
} from '../types/aggregator';
import type { Database } from '../types/db';
import { ADAPTERS } from './adapters';
import { normalizeFeedItem } from './normalize';
import { runPool } from './pool';
import { INITIAL_SOURCE_STATE, isDue, nextSourceState } from './state';

// One collection run (docs/architecture.md, "Collecting a source"; AGG-01, AGG-02, AGG-04).

export const MAX_PARALLEL_SOURCES = 4;
const NOT_AN_ERROR = 'A value that is not an Error was thrown.';

async function loadStates(db: Database): Promise<Map<string, SourceState>> {
  const rows = await db.select().from(sourceStates);
  return new Map(rows.map(({ sourceId, ...state }) => [sourceId, state]));
}

async function saveState(db: Database, sourceId: string, state: SourceState): Promise<void> {
  await db
    .insert(sourceStates)
    .values({ sourceId, ...state })
    .onConflictDoUpdate({ target: sourceStates.sourceId, set: state });
}


async function attempt(deps: CollectorDependencies, entry: RegistryEntry, previous: SourceState, now: Date): Promise<CollectionAttempt> {
  const response = await deps.fetch(endpointAt(entry, now), { etag: previous.etag, lastModified: previous.lastModified });
  switch (response.kind) {
    case 'ok': {
      const parsed = ADAPTERS[entry.adapter](response.body, now);
      const items = parsed.items
        .map((item) => normalizeFeedItem(item, { baseUrl: response.url, now }))
        .filter((item) => item !== null);
      const result = await insertSourceArticles(deps.db, entry.sourceId, items);
      return {
        outcome: { kind: 'success', etag: response.etag, lastModified: response.lastModified },
        status: 'ok',
        fetched: parsed.items.length + parsed.invalid,
        inserted: result.inserted,
      };
    }
    case 'not_modified':
      return {
        outcome: { kind: 'success', etag: response.etag, lastModified: response.lastModified },
        status: 'not_modified',
        fetched: 0,
        inserted: 0,
      };
    case 'retry_after':
      return {
        outcome: { kind: 'deferred', delayMs: response.delayMs, reason: `HTTP ${response.status} with Retry-After` },
        status: 'deferred',
        fetched: 0,
        inserted: 0,
      };
  }
}

// Polls one source and saves its state. A failure of the source (network, HTTP status, invalid body)
// becomes its state and report; only a failure to save the state is thrown.
async function collectSource(deps: CollectorDependencies, entry: RegistryEntry, previous: SourceState): Promise<SourceReport> {
  const started = performance.now();
  const now = deps.now();
  let result: CollectionAttempt;
  try {
    result = await attempt(deps, entry, previous, now);
  } catch (error) {
    result = { outcome: { kind: 'failure', error: error instanceof Error ? error.message : NOT_AN_ERROR }, status: 'failed', fetched: 0, inserted: 0 };
  }
  await saveState(deps.db, entry.sourceId, nextSourceState(previous, result.outcome, now, entry.minIntervalMinutes * 60_000));

  const report: SourceReport = {
    sourceId: entry.sourceId,
    status: result.status,
    fetched: result.fetched,
    inserted: result.inserted,
    skipped: result.fetched - result.inserted,
    durationMs: Math.round(performance.now() - started),
    error: result.outcome.kind === 'failure' ? result.outcome.error : null,
  };
  log(report.status === 'failed' ? 'warn' : 'info', 'Source collected', { ...report });
  return report;
}

// Polls every due source of the registry, four at a time and never two of the same host at once.
// A failing source does not stop the others (AGG-04).
export async function collectSources(deps: CollectorDependencies, registry: readonly RegistryEntry[]): Promise<SourceReport[]> {
  const now = deps.now();
  const states = await loadStates(deps.db);
  const due = registry.filter((entry) => isDue(states.get(entry.sourceId) ?? INITIAL_SOURCE_STATE, now));
  const reports: SourceReport[] = [];
  await runPool(due, { concurrency: MAX_PARALLEL_SOURCES, keyOf: (entry) => new URL(endpointAt(entry, now)).host }, async (entry) => {
    try {
      reports.push(await collectSource(deps, entry, states.get(entry.sourceId) ?? INITIAL_SOURCE_STATE));
    } catch (error) {
      log('error', 'Source state not saved', { sourceId: entry.sourceId, error: error instanceof Error ? error.message : NOT_AN_ERROR });
      throw error;
    }
  });
  return reports;
}
