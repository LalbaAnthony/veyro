import { describe, expect, it } from 'vitest';
import { excludedArticleIds, randomSeed } from '../../../app/feed/rules';
import type { SeenRecord } from '../../../app/types/storage';
import { MAX_EXCLUDED_ARTICLES, seedSchema } from '../../../shared/validation/api';
import { referenceTime, testArticle } from '../storage/support';

describe('feed rules (FEED-01, PREF-07)', () => {
  it('excludes the 3,000 most recently seen articles (PREF-07)', () => {
    const seen: SeenRecord[] = Array.from({ length: MAX_EXCLUDED_ARTICLES + 1 }, (_, n) => ({
      id: testArticle(n).id,
      publishedAt: referenceTime(),
      seenAt: referenceTime(n),
    }));

    const excluded = excludedArticleIds(seen);

    expect(excluded).toHaveLength(MAX_EXCLUDED_ARTICLES);
    expect(excluded[0]).toBe(testArticle(MAX_EXCLUDED_ARTICLES).id);
    expect(excluded).not.toContain(testArticle(0).id);
  });

  it('draws a new seed of 16 bytes for each session (FEED-01)', () => {
    const first = randomSeed();

    expect(seedSchema.safeParse(first).success).toBe(true);
    expect(randomSeed()).not.toBe(first);
  });
});
