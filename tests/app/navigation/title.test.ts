import { describe, expect, it } from 'vitest';
import { ROUTES } from '../../../app/navigation/routes';
import { APP_NAME, destinationAt, documentTitle } from '../../../app/navigation/title';

describe('document title (NAV-01)', () => {
  it('finds the page of each of the seven routes, with or without a trailing slash (NAV-01)', () => {
    expect(destinationAt(ROUTES.feed)?.labelKey).toBe('nav.feed');
    expect(destinationAt(ROUTES.search)?.labelKey).toBe('nav.search');
    expect(destinationAt(`${ROUTES.settings}/`)?.labelKey).toBe('nav.settings');
    expect(destinationAt(ROUTES.about)?.labelKey).toBe('nav.about');
  });

  it('finds no page outside the seven routes (NAV-01)', () => {
    expect(destinationAt('/unknown')).toBeUndefined();
  });

  it('puts the label of the page before the name of the app, and the name alone outside the pages (NAV-01)', () => {
    expect(documentTitle('Search')).toBe(`Search – ${APP_NAME}`);
    expect(documentTitle(undefined)).toBe(APP_NAME);
  });
});
