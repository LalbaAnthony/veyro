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

describe('feed rows', () => {
  it('reads the rows of phase 1 with their shuffle key', () => {
    expect(readRecentRows([{ ...ROW, key: -1.25 }])).toEqual([{ ...ROW, key: -1.25 }]);
    expect(() => readRecentRows([{ ...ROW, key: '-1.25' }])).toThrow();
  });

  it('reads the rows of phase 2 with their publication date to the microsecond', () => {
    const row = { ...ROW, published_position: '2026-12-09T08:00:00.000123Z' };

    expect(readOlderRows([row])).toEqual([row]);
    expect(() => readOlderRows([ROW])).toThrow();
  });
});

describe('search rows', () => {
  it('reads the articles of a search page', () => {
    expect(readSearchRows([ROW])).toEqual([ROW]);
    expect(() => readSearchRows([{ ...ROW, published_at: '9 December' }])).toThrow();
  });
});
