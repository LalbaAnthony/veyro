import { describe, expect, it } from 'vitest';
import { readOlderRows, readRecentRows, readSearchRows } from '../../../../server/validation/rows';

const ROW = {
  id: 'q3Xk2v8mHn1pW0aZbC4dEf',
  url: 'https://example.org/post',
  discussion_url: null,
  source_id: 'lobsters',
  title: 'Title',
  excerpt: null,
  published_at: '2026-12-09T08:00:00.000Z',
};

const COUNTS = { below: 3, equal: 1, total: 12 };

describe('feed rows', () => {
  it('reads the rows of phase 1 with their shuffle key', () => {
    const row = { ...ROW, popularity_counts: null, key: -1.25 };

    expect(readRecentRows([row])).toEqual([row]);
    expect(() => readRecentRows([{ ...row, key: '-1.25' }])).toThrow();
  });

  it('reads the rows of phase 2 with their publication date to the microsecond', () => {
    const row = { ...ROW, popularity_counts: null, published_position: '2026-12-09T08:00:00.000123Z' };

    expect(readOlderRows([row])).toEqual([row]);
    expect(() => readOlderRows([{ ...ROW, popularity_counts: null }])).toThrow();
  });

  it('reads the popularity counts of both phases, or null (ART-09)', () => {
    const recent = { ...ROW, popularity_counts: COUNTS, key: -1.25 };
    const older = { ...ROW, popularity_counts: COUNTS, published_position: '2026-12-09T08:00:00.000123Z' };

    expect(readRecentRows([recent])).toEqual([recent]);
    expect(readOlderRows([older])).toEqual([older]);
    expect(() => readRecentRows([{ ...recent, popularity_counts: { ...COUNTS, below: -1 } }])).toThrow();
    expect(() => readOlderRows([{ ...older, popularity_counts: { below: 3, equal: 1 } }])).toThrow();
    expect(() => readRecentRows([{ ...ROW, key: -1.25 }])).toThrow();
  });
});

describe('search rows', () => {
  it('reads the articles of a search page', () => {
    expect(readSearchRows([ROW])).toEqual([ROW]);
    expect(() => readSearchRows([{ ...ROW, published_at: '9 December' }])).toThrow();
  });
});
