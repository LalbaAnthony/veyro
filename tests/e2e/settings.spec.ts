import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles, expectCurrent, feedPage, mockFeed } from './support/feed.ts';

// Sources, Preferences and About (lot 14), and the installation banner of the Feed. The visibility
// rules and the keyword matching are covered by the unit and app tests.

test.use({ locale: 'en-US' });

function pageTitle(page: Page) {
  return page.getByRole('heading', { level: 1 });
}

function sourceRow(page: Page, name: string) {
  return page.getByRole('listitem').filter({ has: page.getByRole('switch', { name, exact: true }) });
}

test.describe('preferences', () => {
  test('switches the interface language, keeps it after a reload, and follows the browser again on Automatic (PREF-08)', async ({ page }) => {
    await page.goto('/settings');
    await expect(pageTitle(page)).toHaveText('Preferences');
    await expect(page.getByRole('radiogroup', { name: 'Interface language' }).getByRole('radio', { name: 'Automatic' })).toBeChecked();

    await page.getByRole('radiogroup', { name: 'Interface language' }).getByText('Français', { exact: true }).click();

    await expect(pageTitle(page)).toHaveText('Préférences');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

    await page.reload();

    await expect(pageTitle(page)).toHaveText('Préférences');
    const languages = page.getByRole('radiogroup', { name: 'Langue de l’interface' });
    await expect(languages.getByRole('radio', { name: 'Français' })).toBeChecked();

    await languages.getByText('Automatique', { exact: true }).click();

    await expect(pageTitle(page)).toHaveText('Preferences');
    await page.reload();
    await expect(pageTitle(page)).toHaveText('Preferences');
  });

  test('marks the sources hidden by a disabled language, and switches a source off (PREF-03, SRCP-02, SRCP-03)', async ({ page }) => {
    await page.goto('/settings');
    const french = page.getByRole('switch', { name: 'French', exact: true });
    await expect(french).toBeChecked();
    await french.click();
    await expect(french).not.toBeChecked();

    await page.goto('/sources');

    const hidden = sourceRow(page, 'LinuxFr.org').getByRole('link', { name: 'Hidden by your preferences' });
    await expect(hidden).toBeVisible();
    await expect(sourceRow(page, 'Hacker News').getByRole('link', { name: 'Hidden by your preferences' })).toHaveCount(0);
    await expect(sourceRow(page, 'Hacker News').getByRole('link', { name: 'news.ycombinator.com' })).toHaveAttribute(
      'href',
      'https://news.ycombinator.com',
    );

    const hackerNews = page.getByRole('switch', { name: 'Hacker News', exact: true });
    await hackerNews.click();
    await expect(hackerNews).not.toBeChecked();
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Hacker News', exact: true })).not.toBeChecked();

    await sourceRow(page, 'LinuxFr.org').getByRole('link', { name: 'Hidden by your preferences' }).click();
    await expect(pageTitle(page)).toHaveText('Preferences');
  });

  test('adds an excluded keyword, ignores its duplicate and removes it (PREF-05)', async ({ page }) => {
    await page.goto('/settings');
    const field = page.getByRole('textbox', { name: 'Keyword to exclude' });
    const keywords = page.getByRole('region', { name: 'Excluded keywords' });
    await expect(keywords.getByText('0 / 50')).toBeVisible();

    await field.fill('Java');
    await field.press('Enter');

    await expect(field).toHaveValue('');
    await expect(keywords.getByText('1 / 50')).toBeVisible();
    await expect(keywords.getByRole('button', { name: 'Remove “Java”' })).toBeVisible();

    await field.fill('JAVA');
    await field.press('Enter');

    await expect(keywords.getByRole('status')).toHaveText('“Java” is already listed.');
    await expect(keywords.getByText('1 / 50')).toBeVisible();

    await keywords.getByRole('button', { name: 'Remove “Java”' }).click();

    await expect(keywords.getByText('0 / 50')).toBeVisible();
    await expect(keywords.getByRole('button', { name: 'Remove “Java”' })).toHaveCount(0);
  });

  test('offers installation when the browser does, and hands over to its prompt (PWA-04)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium fires beforeinstallprompt.');
    await page.goto('/settings');
    await expect(pageTitle(page)).toHaveText('Preferences');
    await expect(page.getByRole('heading', { name: 'Installation' })).toHaveCount(0);

    await page.evaluate(() => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => {
          document.body.dataset['installPrompted'] = 'true';
          return Promise.resolve();
        },
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      });
      window.dispatchEvent(event);
    });

    await page.getByRole('button', { name: 'Install' }).click();

    await expect(page.locator('body')).toHaveAttribute('data-install-prompted', 'true');
    // The prompt serves once: the browser fires a new one when it offers installation again.
    await expect(page.getByRole('heading', { name: 'Installation' })).toHaveCount(0);
  });
});

test.describe('iOS installation banner', () => {
  // A first launch: nothing in the storage of the site. Without the service worker, which controls
  // the page from the reload on once it is installed: WebKit does not route the requests it lets
  // through, and the feed would reach the server instead of mockFeed.
  test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });

  test('explains installation in Safari on iOS until closed, then never again (PWA-04)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'ios', 'The banner is for Safari on iOS and iPadOS.');
    const [first, second] = e2eArticles(0, 2);
    if (first === undefined || second === undefined) {
      throw new Error('The sessions need two articles.');
    }
    // One article per cold start: past 2 s on screen the first one is seen, and the session that
    // follows the reload would drop it (FEED-08).
    const sessions = [first, second];
    await mockFeed(page, (request) => {
      const article = request.cursor === null ? sessions.shift() : undefined;
      return feedPage(article === undefined ? [] : [article], null);
    });
    await page.goto('/');
    await expectCurrent(page, first);
    const banner = page.getByText('Add Veyro to your home screen', { exact: false });
    await expect(banner).toBeVisible();

    await page.getByRole('button', { name: 'Close' }).click();

    await expect(banner).toBeHidden();
    await page.reload();
    await expectCurrent(page, second);
    await expect(banner).toBeHidden();

    await page.goto('/settings');
    await expect(page.getByText('In Safari, tap Share, then “Add to Home Screen”.', { exact: false })).toBeVisible();
  });
});

test.describe('about', () => {
  test('names the publisher and the host, and credits every source (ABOUT-01, ABOUT-02)', async ({ page }) => {
    await page.goto('/about');

    await expect(pageTitle(page)).toHaveText('About');
    await expect(page.getByRole('region', { name: 'Publisher' })).toContainText('Anthony Lalba');
    await expect(page.getByRole('link', { name: 'anthony.lalba@proton.me' })).toHaveAttribute('href', 'mailto:anthony.lalba@proton.me');
    await expect(page.getByRole('region', { name: 'Host' })).toContainText('Hostinger International Ltd');
    await expect(page.getByRole('region', { name: 'Privacy' })).toContainText('No account, no tracking');
    await expect(page.getByRole('region', { name: 'Sources' }).getByRole('link')).toHaveCount(18);
  });

  test('links the name of the author to their site', async ({ page }) => {
    await page.goto('/about');

    await expect(page.getByText('Made by Anthony Lalba')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Anthony Lalba', exact: true })).toHaveAttribute('href', 'https://anthonylalba.com/');
  });
});
