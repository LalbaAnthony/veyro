import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { e2eArticle, e2eArticles, expectCurrent, feedPage, mockFeed, storedIds, title } from './support/feed.ts';
import { mockSearch } from './support/search.ts';

// WCAG 2.2 AA (PRODUCT.md, "Accessibility & Inclusion"), checked by axe-core on every page and on its
// sheets and dialogs, in the light and dark color schemes. axe finds the failures a machine can find:
// keyboard use, focus and reading order are covered by the other scenarios and by the audits of
// docs/audits/.

const SESSION = e2eArticles(0, 4);
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const COLOR_SCHEMES = ['light', 'dark'] as const;

test.use({ locale: 'en-US' });

// Every violation of the WCAG rules on the page as shown, in both color schemes, one line each.
async function violations(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme });
    // The colors change through 150 ms transitions: measured before their end, a contrast is wrong. A
    // transition replaced by another one is canceled, hence allSettled.
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
    });
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    for (const violation of results.violations) {
      const targets = violation.nodes.map((node) => node.target.join(' ')).join(', ');
      found.push(`${colorScheme} ${violation.id} (${violation.impact ?? 'unknown'}): ${targets}`);
    }
  }
  return found;
}

// Starts a feed session on the mocked articles and waits for its first cover.
async function openFeed(page: Page): Promise<void> {
  const [first] = SESSION;
  if (first === undefined) {
    throw new Error('The session needs an article.');
  }
  await mockFeed(page, (request) => (request.cursor === null ? feedPage(SESSION, null) : feedPage([], null)));
  await page.goto('/');
  await expectCurrent(page, first);
}

test.describe('accessibility', () => {
  test('the feed and the More sheet have no WCAG violation (FEED-10, NAV-01)', async ({ page }) => {
    await openFeed(page);

    expect(await violations(page)).toEqual([]);

    // The More sheet exists below 1024 px only; the sidebar lists its pages from 1024 px.
    const more = page.getByRole('button', { name: 'More', exact: true });
    if (await more.isVisible()) {
      await more.click();
      await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();

      expect(await violations(page)).toEqual([]);
    }
  });

  test('the search results and the filters sheet have no WCAG violation (SEARCH-01)', async ({ page }) => {
    await mockSearch(page, () => ({ articles: SESSION, hasMore: false }));
    await page.goto('/search');
    await page.getByRole('searchbox').fill('kernel');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: e2eArticle(0).title, exact: true })).toBeVisible();

    expect(await violations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Filters' }).click();
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });

  test('Favorites, its overflow menu and its confirmation dialog have no WCAG violation (FAV-02)', async ({ page }) => {
    const [first] = SESSION;
    if (first === undefined) {
      throw new Error('The session needs an article.');
    }
    await openFeed(page);
    await page.getByRole('article').filter({ has: title(page, first) }).getByRole('button', { name: 'Favorite' }).click();
    await expect.poll(() => storedIds(page, 'favorites')).toEqual([first.id]);
    await page.goto('/favorites');
    await expect(page.getByRole('heading', { level: 2, name: first.title, exact: true })).toBeVisible();

    expect(await violations(page)).toEqual([]);

    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(page.getByRole('button', { name: 'Share' })).toBeFocused();

    expect(await violations(page)).toEqual([]);

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByRole('dialog', { name: 'Clear all favorites?' })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });

  test('History has no WCAG violation (HIST-01)', async ({ page }) => {
    const [first] = SESSION;
    if (first === undefined) {
      throw new Error('The session needs an article.');
    }
    await openFeed(page);
    await expect.poll(() => storedIds(page, 'seen'), { timeout: 5000 }).toEqual([first.id]);
    await page.goto('/history');
    await expect(page.getByRole('heading', { level: 2, name: first.title, exact: true })).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });

  for (const path of ['/sources', '/settings', '/about']) {
    test(`${path} has no WCAG violation (SRCP-01, PREF-01, ABOUT-01)`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      expect(await violations(page)).toEqual([]);
    });
  }
});

// Long enough to be cut on a short screen; its source offers a discussion, the widest action row.
const LONG = {
  ...e2eArticle(4),
  title: 'Plusieurs vulnérabilités dans le noyau Linux permettent une exécution de code arbitraire à distance sans authentification',
};

// The box of an element on screen.
async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox();
  if (found === null) {
    throw new Error('The element is not on screen.');
  }
  return found;
}

test.describe('short and narrow screens', () => {
  // A phone in landscape, a 1366 × 768 and a 1440 × 900 screen zoomed to 200 % (WCAG 1.4.4, 1.4.10).
  for (const viewport of [
    { width: 844, height: 390 },
    { width: 683, height: 384 },
    { width: 720, height: 450 },
  ]) {
    test(`a cover at ${String(viewport.width)} × ${String(viewport.height)} keeps its title, its date and its actions apart (PLAT-01)`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await mockFeed(page, (request) => (request.cursor === null ? feedPage([LONG], null) : feedPage([], null)));
      await page.goto('/');
      await expectCurrent(page, LONG);

      const cover = page.locator('article', { has: title(page, LONG) });
      const titleBox = await box(title(page, LONG));
      const dateBox = await box(cover.locator('time'));
      const footerBox = await box(cover.locator('footer'));
      const coverBox = await box(cover);
      // At least one line of the title, cut with an ellipsis above the date, which stays above the actions.
      expect(titleBox.height).toBeGreaterThanOrEqual(18);
      expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(dateBox.y);
      expect(dateBox.y + dateBox.height).toBeLessThanOrEqual(footerBox.y);
      expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(coverBox.y + coverBox.height + 1);
      await expect(title(page, LONG)).toHaveCSS('-webkit-line-clamp', /^\d+$/);
      for (const control of await cover.locator('footer').locator('a, button').all()) {
        if (await control.isVisible()) {
          expect((await box(control)).height).toBeGreaterThanOrEqual(44);
        }
      }
    });
  }

  test('the action row of a cover with a discussion fits a 320 px screen (PLAT-01)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await mockFeed(page, (request) => (request.cursor === null ? feedPage([LONG], null) : feedPage([], null)));
    await page.goto('/');
    await expectCurrent(page, LONG);

    const cover = page.locator('article', { has: title(page, LONG) });
    const coverBox = await box(cover);
    await expect(cover.getByRole('link', { name: 'Discussion' })).toBeVisible();
    for (const control of await cover.locator('footer').locator('a, button').all()) {
      const controlBox = await box(control);
      expect(controlBox.x).toBeGreaterThanOrEqual(coverBox.x);
      expect(controlBox.x + controlBox.width).toBeLessThanOrEqual(coverBox.x + coverBox.width + 1);
    }
  });

  test('the credits of About are 44 px rows on a phone (ABOUT-01)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/about');

    const credits = page.getByRole('region', { name: 'Sources' }).getByRole('link');
    await expect(credits).toHaveCount(18);
    for (const credit of await credits.all()) {
      expect((await box(credit)).height).toBeGreaterThanOrEqual(44);
    }
  });
});
