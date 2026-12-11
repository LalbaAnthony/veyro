import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles, expectCurrent, feedPage, mockFeed, storedIds, title } from './support/feed.ts';
import type { E2eArticle } from '../types/e2e.ts';

// Favorites (lot 13): removal from the list, export, import and Clear all, from a favorite added in
// the feed, against a mocked POST /api/feed. The merge and the validation of the file are covered by
// the app tests.

const SESSION = e2eArticles(0, 4);

test.use({ locale: 'en-US' });

function rowTitle(page: Page, article: E2eArticle) {
  return page.getByRole('heading', { level: 2, name: article.title, exact: true });
}

function row(page: Page, article: E2eArticle) {
  return page.getByRole('listitem').filter({ has: rowTitle(page, article) });
}

// Adds the first article of the session to the favorites from its cover, then opens Favorites.
async function favoriteFromFeed(page: Page): Promise<E2eArticle> {
  const [first] = SESSION;
  if (first === undefined) {
    throw new Error('The session needs an article.');
  }
  await mockFeed(page, (request) => (request.cursor === null ? feedPage(SESSION, null) : feedPage([], null)));
  await page.goto('/');
  await expectCurrent(page, first);
  await page.getByRole('article').filter({ has: title(page, first) }).getByRole('button', { name: 'Favorite' }).click();
  await expect.poll(() => storedIds(page, 'favorites')).toEqual([first.id]);
  await page.goto('/favorites');
  await expect(rowTitle(page, first)).toBeVisible();
  return first;
}

async function importFile(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import' }).click();
  await (await choosing).setFiles(file);
}

test.describe('favorites', () => {
  test('keeps a removed favorite listed until the page is left (FAV-02)', async ({ page }) => {
    const first = await favoriteFromFeed(page);
    const favorite = row(page, first).getByRole('button', { name: 'Favorite' });

    await favorite.click();

    await expect(favorite).toHaveAttribute('aria-pressed', 'false');
    await expect(rowTitle(page, first)).toBeVisible();
    await expect.poll(() => storedIds(page, 'favorites')).toEqual([]);

    await page.reload();

    await expect(page.getByText('No favorites.', { exact: false })).toBeVisible();
  });

  test('exports the favorites, then imports the file back after Clear all (FAV-03, FAV-04, FAV-05)', async ({ page }) => {
    const first = await favoriteFromFeed(page);

    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^veyro-favorites-\d{4}-\d{2}-\d{2}\.json$/);
    const exported = test.info().outputPath(download.suggestedFilename());
    await download.saveAs(exported);

    await page.getByRole('button', { name: 'Clear all' }).click();
    await page.getByRole('dialog', { name: 'Clear all favorites?' }).getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('No favorites.', { exact: false })).toBeVisible();
    expect(await storedIds(page, 'favorites')).toEqual([]);

    await importFile(page, exported);

    await expect(page.getByText('1 favorite imported, 0 already present.')).toBeVisible();
    await expect(rowTitle(page, first)).toBeVisible();
    await expect(row(page, first).getByRole('button', { name: 'Favorite' })).toHaveAttribute('aria-pressed', 'true');
    expect(await storedIds(page, 'favorites')).toEqual([first.id]);

    // Imported twice, the file adds nothing.
    await importFile(page, exported);

    await expect(page.getByText('0 favorites imported, 1 already present.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);
  });

  test('rejects a file that is not an export, and imports nothing (FAV-05)', async ({ page }) => {
    await page.goto('/favorites');
    await expect(page.getByText('No favorites.', { exact: false })).toBeVisible();

    await importFile(page, { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"notes": []}') });

    const error = page.getByText('This file is not a Veyro favorites export. Nothing was imported.');
    await expect(error).toBeVisible();
    expect(await storedIds(page, 'favorites')).toEqual([]);

    await page.getByRole('button', { name: 'Close' }).click();
    await expect(error).toBeHidden();
  });
});
