import { describe, expect, it } from 'vitest';
import { isMorePath, ROUTES } from '../../../app/navigation/routes';

describe('isMorePath (NAV-01)', () => {
  it('marks the More tab as current on Sources, Preferences and About (NAV-01)', () => {
    expect(isMorePath(ROUTES.sources)).toBe(true);
    expect(isMorePath(ROUTES.settings)).toBe(true);
    expect(isMorePath(`${ROUTES.about}/`)).toBe(true);
  });

  it('leaves it unmarked on the pages of the other tabs (NAV-01)', () => {
    expect(isMorePath(ROUTES.feed)).toBe(false);
    expect(isMorePath(ROUTES.search)).toBe(false);
    expect(isMorePath(ROUTES.favorites)).toBe(false);
    expect(isMorePath(ROUTES.history)).toBe(false);
  });
});
