import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles, feedPage, mockFeed } from './support/feed.ts';
import type { E2eBreakpoint, E2eLanguage, E2ePage, E2eText } from '../types/e2e.ts';

const PAGES: readonly E2ePage[] = [
  { path: '/', label: { fr: 'Flux', en: 'Feed' }, inMoreSheet: false },
  { path: '/search', label: { fr: 'Recherche', en: 'Search' }, inMoreSheet: false },
  { path: '/favorites', label: { fr: 'Favoris', en: 'Favorites' }, inMoreSheet: false },
  { path: '/history', label: { fr: 'Historique', en: 'History' }, inMoreSheet: false },
  { path: '/sources', label: { fr: 'Sources', en: 'Sources' }, inMoreSheet: true },
  { path: '/settings', label: { fr: 'Préférences', en: 'Preferences' }, inMoreSheet: true },
  { path: '/about', label: { fr: 'À propos', en: 'About' }, inMoreSheet: true },
];

const MAIN_NAVIGATION: E2eText = { fr: 'Navigation principale', en: 'Main navigation' };
const MORE: E2eText = { fr: 'Plus', en: 'More' };
const CLOSE: E2eText = { fr: 'Fermer', en: 'Close' };

// Browser locales: the interface follows the language of the browser (PREF-08).
const LOCALES: Readonly<Record<E2eLanguage, string>> = { fr: 'fr-FR', en: 'en-US' };

// Compact, medium and expanded layouts of DESIGN.md.
const COMPACT = { width: 390, height: 844 };

const BREAKPOINTS: readonly E2eBreakpoint[] = [
  { name: 'compact', viewport: COMPACT, sidebar: false },
  { name: 'medium', viewport: { width: 800, height: 1100 }, sidebar: false },
  { name: 'expanded', viewport: { width: 1280, height: 800 }, sidebar: true },
];

function mainNavigation(page: Page, language: E2eLanguage) {
  // The sidebar and the tab bar share this name; the one hidden at the current width is ignored.
  return page.getByRole('navigation', { name: MAIN_NAVIGATION[language] });
}

function moreSheet(page: Page, language: E2eLanguage) {
  return page.getByRole('dialog', { name: MORE[language] });
}

// Goes to a page through the navigation shown at this breakpoint, and checks that it is shown and
// marked as current.
async function navigate(page: Page, target: E2ePage, language: E2eLanguage, breakpoint: E2eBreakpoint): Promise<void> {
  const navigation = mainNavigation(page, language);
  if (breakpoint.sidebar || !target.inMoreSheet) {
    await navigation.getByRole('link', { name: target.label[language], exact: true }).click();
  } else {
    await navigation.getByRole('button', { name: MORE[language] }).click();
    const sheet = moreSheet(page, language);
    await sheet.getByRole('link', { name: target.label[language], exact: true }).click();
    await expect(sheet).toBeHidden();
  }

  await expect.poll(() => new URL(page.url()).pathname).toBe(target.path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(target.label[language]);
  // Each page has its own document title (WCAG 2.4.2).
  await expect(page).toHaveTitle(`${target.label[language]} – Veyro`);
  if (breakpoint.sidebar || !target.inMoreSheet) {
    await expect(navigation.getByRole('link', { name: target.label[language], exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  } else {
    await expect(navigation.getByRole('button', { name: MORE[language] })).toHaveAttribute('data-current', 'true');
  }
}

// Fails the test on a console error, such as a CSP violation, and on a request to another origin
// (NFR-03).
function watchPage(page: Page, origin: string): () => void {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    problems.push(`page error: ${error.message}`);
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol !== 'data:' && url.origin !== origin) {
      problems.push(`third-party request: ${request.url()}`);
    }
  });
  return () => {
    expect(problems).toEqual([]);
  };
}

// The feed is mocked: these tests cover the shell, and the cold starts of every test, run in
// parallel from one address, would otherwise reach the rate limit of POST /api/feed.
test.beforeEach(async ({ page }) => {
  await mockFeed(page, () => feedPage(e2eArticles(0, 3), null));
});

for (const breakpoint of BREAKPOINTS) {
  for (const language of ['fr', 'en'] as const) {
    test.describe(`${breakpoint.name} layout, ${language}`, () => {
      test.use({ viewport: breakpoint.viewport, locale: LOCALES[language] });

      test('reaches every page from every other page (NAV-01, I18N-01, PREF-08)', async ({ page, baseURL }) => {
        // About fifty navigations: WebKit needs more than the default 30 seconds.
        test.setTimeout(90_000);
        const checkPage = watchPage(page, new URL(baseURL ?? '').origin);
        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('lang', language);

        // Each pair of pages once, both ways: from the first to the second and back.
        for (const [index, from] of PAGES.entries()) {
          if (index > 0) {
            await navigate(page, from, language, breakpoint);
          }
          for (const to of PAGES.slice(index + 1)) {
            await navigate(page, to, language, breakpoint);
            await navigate(page, from, language, breakpoint);
          }
        }
        checkPage();
      });
    });
  }
}

for (const breakpoint of BREAKPOINTS) {
  test.describe(`${breakpoint.name} layout, short window`, () => {
    // Short enough for the content of Preferences to run past the bottom of the window.
    test.use({ viewport: { width: breakpoint.viewport.width, height: 600 }, locale: LOCALES.en });

    test('scrolls the pages in their own area, never the document (NAV-01)', async ({ page }) => {
      for (const target of PAGES) {
        await page.goto(target.path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(target.label.en);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
        );
        expect(overflow, target.path).toBe(0);
      }
    });
  });
}

test.describe('More sheet', () => {
  test.use({ viewport: COMPACT, locale: LOCALES.en });

  test('closes on its Close button and on Escape (NAV-01)', async ({ page }) => {
    await page.goto('/');
    const moreTab = mainNavigation(page, 'en').getByRole('button', { name: MORE.en });
    const sheet = moreSheet(page, 'en');

    await moreTab.click();
    await expect(sheet).toBeVisible();
    await expect(moreTab).toHaveAttribute('aria-expanded', 'true');
    await sheet.getByRole('button', { name: CLOSE.en }).click();
    await expect(sheet).toBeHidden();
    await expect(moreTab).toHaveAttribute('aria-expanded', 'false');

    await moreTab.click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  test('closes when the window reaches the sidebar layout (NAV-01)', async ({ page }) => {
    await page.goto('/');
    await mainNavigation(page, 'en').getByRole('button', { name: MORE.en }).click();
    await expect(moreSheet(page, 'en')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(moreSheet(page, 'en')).toBeHidden();
  });
});
