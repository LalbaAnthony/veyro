import type { AppLocale } from '../types/locale';

// Publication date of an article, in the interface language and the time zone of the browser
// (I18N-03): relative under 7 days ("il y a 5 h", "3 days ago"), then the date ("28 nov.", with the
// year when it is not the current one).

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const RELATIVE_LIMIT_MS = 7 * DAY_MS;

const NO_BREAK_SPACE = String.fromCodePoint(0xa0);

function relativeAge(ageMs: number, locale: AppLocale): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'always', style: 'short' });
  if (ageMs < HOUR_MS) {
    // An article of the last minute reads as one minute old, never as "0 min".
    return format.format(-Math.max(1, Math.floor(ageMs / MINUTE_MS)), 'minute');
  }
  if (ageMs < DAY_MS) {
    return format.format(-Math.floor(ageMs / HOUR_MS), 'hour');
  }
  return format.format(-Math.floor(ageMs / DAY_MS), 'day');
}

export function formatArticleDate(publishedAt: string, now: number, locale: AppLocale): string {
  const published = Date.parse(publishedAt);
  // A date ahead of the clock of the device reads as just published.
  const ageMs = Math.max(0, now - published);
  if (ageMs < RELATIVE_LIMIT_MS) {
    const text = relativeAge(ageMs, locale);
    // French Spacing Rule of DESIGN.md: a no-break space between a number and its unit.
    return locale === 'fr' ? text.replace(/(\d) (?=\p{L})/gu, `$1${NO_BREAK_SPACE}`) : text;
  }
  const date = new Date(published);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}
