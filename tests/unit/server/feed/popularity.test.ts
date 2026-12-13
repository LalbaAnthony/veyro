import { describe, expect, it } from 'vitest';
import { MIN_POPULARITY_SAMPLE, popularityLevel } from '../../../../server/feed/popularity';

describe('popularityLevel (ART-09)', () => {
  it('has no level without a popularity', () => {
    expect(popularityLevel(null)).toBeNull();
  });

  it('has no level while the source has fewer than 10 articles with a popularity', () => {
    expect(MIN_POPULARITY_SAMPLE).toBe(10);
    expect(popularityLevel({ below: 8, equal: 1, total: 9 })).toBeNull();
    expect(popularityLevel({ below: 9, equal: 1, total: 10 })).toBe(3);
  });

  it('gives level 3 from the 80th percentile, level 2 from the 50th, level 1 below', () => {
    // Ten distinct values: the rank of the n-th lowest is (n - 1 + 0.5) / 10.
    const levels = Array.from({ length: 10 }, (_, below) => popularityLevel({ below, equal: 1, total: 10 }));
    expect(levels).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 3, 3]);
  });

  it('counts ties as half below', () => {
    // Rank (40 + 20 / 2) / 100 = 0.5.
    expect(popularityLevel({ below: 40, equal: 20, total: 100 })).toBe(2);
    // Rank (39 + 21 / 2) / 100 = 0.495.
    expect(popularityLevel({ below: 39, equal: 21, total: 100 })).toBe(1);
    // Rank (70 + 20 / 2) / 100 = 0.8.
    expect(popularityLevel({ below: 70, equal: 20, total: 100 })).toBe(3);
  });

  it('puts every article at level 2 when the whole source shares one value', () => {
    expect(popularityLevel({ below: 0, equal: 30, total: 30 })).toBe(2);
  });
});
