import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { purgeExpiredArticles } from '../../../../server/aggregator/purge';
import { insertSourceArticles } from '../../../../server/db/articles';
import { articles } from '../../../../server/db/schema';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const DAY = 24 * 60 * 60 * 1000;

afterAll(() => connection.close());
beforeEach(() => resetTestDatabase(db));

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

describe('purgeExpiredArticles', () => {
  it('deletes the articles published more than 90 days ago (AGG-03)', async () => {
    await insertSourceArticles(db, 'linuxfr', [
      { url: 'https://example.com/expired', discussionUrl: null, title: 'Expired', excerpt: null, publishedAt: daysAgo(91), popularity: null },
      { url: 'https://example.com/kept', discussionUrl: null, title: 'Kept', excerpt: null, publishedAt: daysAgo(89), popularity: null },
    ]);

    expect(await purgeExpiredArticles(db)).toBe(1);
    expect(await db.select({ title: articles.title }).from(articles)).toEqual([{ title: 'Kept' }]);
  });

  it('deletes nothing when every article is recent', async () => {
    expect(await purgeExpiredArticles(db)).toBe(0);
  });
});
