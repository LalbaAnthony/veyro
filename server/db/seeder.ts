import { fakerEN, fakerFR } from '@faker-js/faker';
import type { Faker } from '@faker-js/faker';
import { SOURCES } from '../../shared/catalog/sources';
import { characterCount } from '../../shared/text/length';
import { normalizeText } from '../../shared/text/normalize';
import type { ArticleInput } from '../types/article';
import type { Database } from '../types/db';
import type { ServerEnv } from '../types/env';
import type { SeedBatch, SeedResult } from '../types/seed';
import { insertSourceArticles } from './articles';
import { articles } from './schema';

// Fake articles for development (docs/development.md, "Seeder"). Text is reproducible; dates are
// relative to the time of the run.

export const SEED_ARTICLE_COUNT = 600;
// Two articles out of five fall within the last 72 hours, to exercise both phases of the feed.
const RECENT_PER_FIVE = 2;
const RECENT_WINDOW_MS = 72 * 60 * 60 * 1000;
const HISTORY_MS = 90 * 24 * 60 * 60 * 1000;
// Content ranges of the feed brief, in characters.
export const SEED_TITLE_LENGTH = { min: 20, max: 150 } as const;
export const SEED_EXCERPT_LENGTH = { min: 0, max: 500 } as const;
const MAX_SLUG_LENGTH = 60;
const FAKER_SEED = 20261210;
// Sources whose articles carry a discussion link (SRC-05).
export const SEED_AGGREGATOR_SOURCES: ReadonlySet<string> = new Set(['hacker-news', 'lobsters', 'journal-du-hacker']);
// Sources whose articles carry a popularity (ART-09), and its range. Derived from the index rather
// than drawn from faker, so that the text of the articles stays the same.
export const SEED_POPULARITY_SOURCES: ReadonlySet<string> = new Set([
  'hacker-news',
  'lobsters',
  'dev-community',
  'ars-technica',
  'krebs-on-security',
]);
export const SEED_MAX_POPULARITY = 999;
const POPULARITY_STEP = 7919;

export function assertSeedingAllowed(nodeEnv: ServerEnv['NODE_ENV']): void {
  if (nodeEnv === 'production') {
    throw new Error('The seeder deletes every article: it refuses to run with NODE_ENV=production.');
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

// Words of the source language cut on a whole word, about `target` characters long and within
// [min, max]; split into sentences ending with a period when `sentences` is set. Empty when the
// first word alone exceeds `max`.
function fakeWords(faker: Faker, range: { readonly min: number; readonly max: number }, sentences: boolean): string {
  const target = faker.number.int(range);
  const suffix = sentences ? '.' : '';
  let text = '';
  let wordsLeftInSentence = 0;
  for (;;) {
    const startsSentence = text === '' || (sentences && wordsLeftInSentence === 0);
    if (startsSentence) {
      wordsLeftInSentence = faker.number.int({ min: 6, max: 14 });
    }
    const word = startsSentence ? capitalize(faker.word.sample()) : faker.word.sample();
    const separator = text === '' ? '' : startsSentence ? `${suffix} ` : ' ';
    const next = `${text}${separator}${word}`;
    const length = characterCount(next) + suffix.length;
    if (length > range.max || (length > target && characterCount(text) + suffix.length >= range.min)) {
      break;
    }
    text = next;
    wordsLeftInSentence -= 1;
  }
  return text === '' ? text : `${text}${suffix}`;
}

function slugify(title: string, index: number): string {
  const slug = normalizeText(title)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, '');
  return `${slug}-${index}`;
}

// Text depends only on FAKER_SEED; publication dates are spread over the 90 days before `now`.
export function buildSeedArticles(now: Date): SeedBatch[] {
  fakerEN.seed(FAKER_SEED);
  fakerFR.seed(FAKER_SEED);
  const batches = SOURCES.map((source) => ({ source, items: new Array<ArticleInput>() }));
  for (let index = 0; index < SEED_ARTICLE_COUNT; index += 1) {
    const batch = batches[index % batches.length];
    if (batch === undefined) {
      throw new Error('The catalog has no source.');
    }
    const { source, items } = batch;
    const faker = source.language === 'fr' ? fakerFR : fakerEN;
    const recent = index % 5 < RECENT_PER_FIVE;
    const publishedAt = faker.date.between({
      from: now.getTime() - (recent ? RECENT_WINDOW_MS : HISTORY_MS),
      to: now.getTime() - (recent ? 0 : RECENT_WINDOW_MS),
    });
    const title = fakeWords(faker, SEED_TITLE_LENGTH, false);
    const excerpt = fakeWords(faker, SEED_EXCERPT_LENGTH, true);
    const slug = slugify(title, index);
    items.push({
      url: `https://example.com/${source.id}/${slug}`,
      discussionUrl: SEED_AGGREGATOR_SOURCES.has(source.id) ? `https://example.com/${source.id}/discussions/${slug}` : null,
      title,
      // An empty excerpt stands for a source that provides none (ART-01).
      excerpt: excerpt === '' ? null : excerpt,
      publishedAt,
      popularity: SEED_POPULARITY_SOURCES.has(source.id) ? (index * POPULARITY_STEP) % (SEED_MAX_POPULARITY + 1) : null,
    });
  }
  return batches.map(({ source, items }) => ({ sourceId: source.id, items }));
}

// Empties the articles table, then inserts the fake articles source by source through the insert
// function of the aggregator.
export async function seedDatabase(
  db: Database,
  options: { readonly nodeEnv: ServerEnv['NODE_ENV']; readonly now: Date },
): Promise<SeedResult> {
  assertSeedingAllowed(options.nodeEnv);
  const deleted = await db.delete(articles).returning({ id: articles.id });
  let inserted = 0;
  for (const batch of buildSeedArticles(options.now)) {
    const result = await insertSourceArticles(db, batch.sourceId, batch.items);
    inserted += result.inserted;
  }
  return { deleted: deleted.length, inserted };
}
