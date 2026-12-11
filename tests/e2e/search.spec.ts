import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles } from './support/feed.ts';
import { mockSearch, searchParameters } from './support/search.ts';

// Search (lot 12): the field, the filters sheet, the list rows and their overflow menu, with a mocked
// GET /api/search. The query, its ranking and its filters are covered by the integration tests.

const PAGE_SIZE = 20;
const RESULTS = e2eArticles(0, PAGE_SIZE + 4);

test.use({ locale: 'en-US' });

function field(page: Page) {
  return page.getByRole('searchbox', { name: 'Search articles' });
}

function rowTitle(page: Page, title: string) {
  return page.getByRole('heading', { level: 2, name: title, exact: true });
}

test.describe('search', () => {
  test('needs a connection, and searches once the network is back (SEARCH-08)', async ({ page, context }) => {
    const [first] = RESULTS;
    if (first === undefined) {
      throw new Error('The results need an article.');
    }
    const requests = await mockSearch(page, () => ({ articles: [first], hasMore: false }));
    await page.goto('/search');
    await expect(field(page)).toBeVisible();

    await context.setOffline(true);
    await field(page).fill('postgres');
    await field(page).press('Enter');

    await expect(page.getByText('Search needs a connection. It will resume as soon as the network is back.')).toBeVisible();
    expect(requests).toEqual([]);

    await context.setOffline(false);

    await expect(rowTitle(page, first.title)).toBeVisible();
    expect(requests.map(searchParameters)).toEqual([{ q: 'postgres', page: '1' }]);
  });

  test('searches as the user types, then loads the next page near the end of the list (SEARCH-06)', async ({ page }) => {
    const requests = await mockSearch(page, (parameters) =>
      parameters.get('page') === '1'
        ? { articles: RESULTS.slice(0, PAGE_SIZE), hasMore: true }
        : { articles: RESULTS.slice(PAGE_SIZE), hasMore: false },
    );
    await page.goto('/search');
    await expect(page.getByText('Every word is required.', { exact: false })).toBeVisible();

    await field(page).pressSequentially('sqlite');

    const titles = page.getByRole('heading', { level: 2 });
    await expect(titles).toHaveCount(PAGE_SIZE);
    // One request once the typing stops.
    expect(requests.map(searchParameters)).toEqual([{ q: 'sqlite', page: '1' }]);

    await titles.nth(PAGE_SIZE - 1).scrollIntoViewIfNeeded();

    await expect(titles).toHaveCount(RESULTS.length);
    expect(requests.map(searchParameters)).toEqual([
      { q: 'sqlite', page: '1' },
      { q: 'sqlite', page: '2' },
    ]);
  });

  test('narrows the search through the filters sheet, applied when it closes (SEARCH-04)', async ({ page }) => {
    const requests = await mockSearch(page, () => ({ articles: RESULTS.slice(0, 3), hasMore: false }));
    await page.goto('/search');
    await field(page).fill('noyau');
    await field(page).press('Enter');
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Filters' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await sheet.getByRole('group', { name: 'Language' }).getByText('FR', { exact: true }).click();
    await sheet.getByRole('checkbox', { name: /open source/i }).check();
    await sheet.getByRole('checkbox', { name: /^LinuxFr\.org/ }).check();
    expect(requests).toHaveLength(1);
    await page.keyboard.press('Escape');

    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filters (3)' })).toBeVisible();
    await expect.poll(() => requests.map(searchParameters)).toEqual([
      { q: 'noyau', page: '1' },
      { q: 'noyau', sources: 'linuxfr', themes: 'oss', language: 'fr', page: '1' },
    ]);

    await page.getByRole('button', { name: 'Filters (3)' }).click();
    await sheet.getByRole('button', { name: 'Reset' }).click();
    await sheet.getByRole('button', { name: 'Show results' }).click();

    await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeVisible();
    await expect.poll(() => requests.length).toBe(3);
  });

  test('offers the four article actions on each row (ART-05)', async ({ page }) => {
    const [first] = RESULTS;
    if (first === undefined || first.discussionUrl === null) {
      throw new Error('The first result needs a discussion.');
    }
    await mockSearch(page, () => ({ articles: RESULTS.slice(0, 3), hasMore: false }));
    await page.goto('/search');
    await field(page).fill('sqlite');
    await field(page).press('Enter');

    const row = page.getByRole('listitem').filter({ has: rowTitle(page, first.title) });
    await expect(row.getByRole('link', { name: first.title })).toHaveAttribute('href', first.url);
    await expect(row.getByRole('button', { name: 'Favorite' })).toHaveAttribute('aria-pressed', 'false');
    const more = row.getByRole('button', { name: 'More actions' });
    await more.click();

    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: 'Share' })).toBeFocused();
    await expect(page.getByRole('link', { name: 'Discussion' })).toHaveAttribute('href', first.discussionUrl);
    await page.keyboard.press('Escape');

    await expect(page.getByRole('button', { name: 'Share' })).toBeHidden();
    await expect(more).toBeFocused();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
  });
});
