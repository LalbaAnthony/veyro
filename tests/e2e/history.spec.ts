import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles, expectCurrent, feedPage, mockFeed, storedIds } from './support/feed.ts';

// History (lot 13): the articles seen in the feed, and Clear all behind a confirmation, against a
// mocked POST /api/feed. The order and the cap of the list are covered by the storage tests.

const SESSION = e2eArticles(0, 4);

test.use({ locale: 'en-US' });

function rowTitle(page: Page, title: string) {
  return page.getByRole('heading', { level: 2, name: title, exact: true });
}

test.describe('history', () => {
  test('lists an article seen in the feed, and clears the list without bringing it back to the feed (HIST-01, HIST-04)', async ({ page }) => {
    const [first, second] = SESSION;
    if (first === undefined || second === undefined) {
      throw new Error('The session needs two articles.');
    }
    await mockFeed(page, (request) => (request.cursor === null ? feedPage(SESSION, null) : feedPage([], null)));
    await page.goto('/');
    await expectCurrent(page, first);
    await expect.poll(() => storedIds(page, 'seen'), { timeout: 5000 }).toEqual([first.id]);

    await page.goto('/history');

    await expect(rowTitle(page, first.title)).toBeVisible();
    await expect(rowTitle(page, second.title)).toHaveCount(0);

    // Escape cancels: the list stays.
    await page.getByRole('button', { name: 'Clear all' }).click();
    const dialog = page.getByRole('dialog', { name: 'Clear the history?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(rowTitle(page, first.title)).toBeVisible();

    await page.getByRole('button', { name: 'Clear all' }).click();
    await dialog.getByRole('button', { name: 'Clear all' }).click();

    await expect(page.getByText('No article seen yet.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeDisabled();
    expect(await storedIds(page, 'history')).toEqual([]);
    expect(await storedIds(page, 'seen')).toEqual([first.id]);
  });
});
