import { describe, expect, it } from 'vitest';
import { formatArticleDate } from '../../../app/article/date';

const NOW = Date.parse('2026-12-11T10:00:00.000Z');
const NO_BREAK_SPACE = String.fromCodePoint(0xa0);
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function publishedBefore(ageMs: number): string {
  return new Date(NOW - ageMs).toISOString();
}

describe('article date (I18N-03)', () => {
  it('reads relative under 7 days, in the interface language (I18N-03)', () => {
    expect(formatArticleDate(publishedBefore(52 * MINUTE_MS), NOW, 'fr')).toBe(`il y a 52${NO_BREAK_SPACE}min`);
    expect(formatArticleDate(publishedBefore(5 * HOUR_MS + 59 * MINUTE_MS), NOW, 'fr')).toBe(`il y a 5${NO_BREAK_SPACE}h`);
    expect(formatArticleDate(publishedBefore(6 * DAY_MS + 23 * HOUR_MS), NOW, 'fr')).toBe(`il y a 6${NO_BREAK_SPACE}j`);
    expect(formatArticleDate(publishedBefore(52 * MINUTE_MS), NOW, 'en')).toBe('52 min. ago');
    expect(formatArticleDate(publishedBefore(3 * DAY_MS), NOW, 'en')).toBe('3 days ago');
  });

  it('reads one minute for an article of the last minute or ahead of the clock (I18N-03)', () => {
    expect(formatArticleDate(publishedBefore(10 * 1000), NOW, 'en')).toBe('1 min. ago');
    expect(formatArticleDate(publishedBefore(-HOUR_MS), NOW, 'en')).toBe('1 min. ago');
  });

  it('gives the date from 7 days, with the year when it is not the current one (I18N-03)', () => {
    expect(formatArticleDate('2026-11-28T12:00:00.000Z', NOW, 'fr')).toBe('28 nov.');
    expect(formatArticleDate('2026-11-28T12:00:00.000Z', NOW, 'en')).toBe('Nov 28');
    expect(formatArticleDate('2025-12-01T12:00:00.000Z', NOW, 'fr')).toBe('1 déc. 2025');
    expect(formatArticleDate('2025-12-01T12:00:00.000Z', NOW, 'en')).toBe('Dec 1, 2025');
  });
});
