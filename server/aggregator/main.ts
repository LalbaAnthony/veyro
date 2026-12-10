import { Cron } from 'croner';
import { connectDatabase } from '../db/client';
import { log } from '../log';
import { REGISTRY } from '../sources/registry';
import type { CollectorDependencies } from '../types/aggregator';
import { readAggregatorArgs } from '../validation/args';
import { readAggregatorEnv } from '../validation/env';
import { collectSources, MAX_PARALLEL_SOURCES } from './collect';
import { defaultFetchPolicy, fetchFeed } from './fetch';
import { purgeExpiredArticles } from './purge';
import { guardAgainstOverlap } from './schedule';

// The aggregator process (docs/architecture.md, "Aggregator"): a collection at startup and every hour
// (AGG-01), the purge every night (AGG-03). `--once` runs a single collection and exits.

const args = readAggregatorArgs();
const env = readAggregatorEnv();
const connection = connectDatabase(env.DATABASE_URL, { max: MAX_PARALLEL_SOURCES + 1 });
const policy = defaultFetchPolicy(env.PUBLIC_URL);
const deps: CollectorDependencies = {
  db: connection.db,
  fetch: (url, conditional) => fetchFeed(url, conditional, policy),
  now: () => new Date(),
};

async function collect(): Promise<void> {
  const reports = await collectSources(deps, REGISTRY);
  log('info', 'Collection finished', {
    sources: reports.length,
    inserted: reports.reduce((total, report) => total + report.inserted, 0),
    failed: reports.filter((report) => report.status === 'failed').length,
  });
}

async function purge(): Promise<void> {
  log('info', 'Purge finished', { deleted: await purgeExpiredArticles(connection.db) });
}

if (args.once) {
  try {
    await collect();
  } finally {
    await connection.close();
  }
} else {
  const guardedCollect = guardAgainstOverlap('Collection', collect);
  const jobs = [
    new Cron('0 * * * *', { name: 'collect', timezone: 'UTC' }, guardedCollect),
    new Cron('0 3 * * *', { name: 'purge', timezone: 'Europe/Paris' }, guardAgainstOverlap('Purge', purge)),
  ];
  const stop = async (signal: string): Promise<void> => {
    log('info', 'Aggregator stopping', { signal });
    for (const job of jobs) {
      job.stop();
    }
    await connection.close();
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      void stop(signal);
    });
  }
  log('info', 'Aggregator started', { sources: REGISTRY.length });
  await guardedCollect();
}
