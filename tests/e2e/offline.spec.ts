import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { e2eArticles, expectCurrent, feedPage, mockFeed, storedIds } from './support/feed.ts';

// The installable app and its offline shell (lot 11): the production build, its prerendered shell
// precached by the service worker, a mocked POST /api/feed.

const SESSION = e2eArticles(0, 12);
// Long enough for the article to be seen (FEED-08).
const SEEN_DELAY_MS = 2500;

test.use({ locale: 'en-US' });

// The Content Security Policy violations the page reports in its console.
function watchPolicyViolations(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /content security policy|refused to/i.test(message.text())) {
      violations.push(message.text());
    }
  });
  return violations;
}

// Waits until the service worker is active, its precache filled during its installation.
async function serviceWorkerReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

test.describe('offline app', () => {
  test('starts offline on the reserve, minus the articles seen since (FEED-02, PWA-02)', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only.');
    const [first, second] = SESSION;
    if (first === undefined || second === undefined) {
      throw new Error('The session needs two articles.');
    }
    const violations = watchPolicyViolations(page);
    await mockFeed(page, (request) => (request.cursor === null ? feedPage(SESSION, null) : feedPage([], null)));
    await page.goto('/');
    await expectCurrent(page, first);
    await serviceWorkerReady(page);
    await expect.poll(() => storedIds(page, 'seen'), { timeout: SEEN_DELAY_MS * 2 }).toEqual([first.id]);

    await context.setOffline(true);
    await page.reload();

    await expectCurrent(page, second);
    expect(await storedIds(page, 'queue')).not.toContain(first.id);
    // The API is never answered from the cache, nor by the shell.
    const health = await page.evaluate(() =>
      fetch('/api/health').then(
        (response) => `answered ${String(response.status)}`,
        () => 'failed',
      ),
    );
    expect(health).toBe('failed');
    expect(violations).toEqual([]);
  });

  test('opens any page offline from the precached shell (PWA-02)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only.');
    const violations = watchPolicyViolations(page);
    await mockFeed(page, () => feedPage(SESSION, null));
    await page.goto('/');
    await serviceWorkerReady(page);

    await context.setOffline(true);
    await page.goto('/about');

    await expect(page.getByRole('heading', { level: 1, name: 'About' })).toBeVisible();
    expect(violations).toEqual([]);
  });
});

test.describe('installable app', () => {
  test('serves the prerendered shell with the hashes of its inline scripts in its policy (NFR-03)', async ({
    page,
  }) => {
    const violations = watchPolicyViolations(page);
    await mockFeed(page, () => feedPage(SESSION, null));

    const response = await page.goto('/');

    const policy = response?.headers()['content-security-policy'] ?? '';
    expect(policy).toMatch(/script-src 'self'( 'sha256-[A-Za-z0-9+/]+=*')+;/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Feed');
    expect(violations).toEqual([]);
  });

  test('links a manifest of the app with its icons (PWA-01)', async ({ page, request }) => {
    await mockFeed(page, () => feedPage(SESSION, null));
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0B0A10');
    await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute(
      'content',
      'black-translucent',
    );

    const manifest = await request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBe(true);
    expect(await manifest.json()).toMatchObject({
      name: 'Veyro',
      start_url: '/',
      display: 'standalone',
      theme_color: '#0B0A10',
      background_color: '#0B0A10',
    });
    for (const icon of ['/pwa-192x192.png', '/pwa-512x512.png', '/maskable-icon-512x512.png', '/apple-touch-icon-180x180.png']) {
      const response = await request.get(icon);
      expect(response.headers()['content-type'], icon).toBe('image/png');
    }
  });

  test('rounds the corners of the favicon (PWA-01)', async ({ page, request }) => {
    await mockFeed(page, () => feedPage(SESSION, null));
    await page.goto('/');
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.ico');

    // Not loaded by the page: Playwright aborts its requests for /favicon.ico once a route is mocked.
    const favicon = await (await request.get('/favicon.ico')).body();
    const opacities = await page.evaluate(async (data) => {
      const icon = new Image();
      icon.src = `data:image/x-icon;base64,${data}`;
      await icon.decode();
      const canvas = document.createElement('canvas');
      canvas.width = icon.naturalWidth;
      canvas.height = icon.naturalHeight;
      const context = canvas.getContext('2d');
      if (context === null) {
        throw new Error('No 2D canvas');
      }
      context.drawImage(icon, 0, 0);
      const [right, bottom] = [canvas.width - 1, canvas.height - 1];
      const opacity = (x: number, y: number) => context.getImageData(x, y, 1, 1).data[3];
      return {
        corners: [opacity(0, 0), opacity(right, 0), opacity(0, bottom), opacity(right, bottom)],
        center: opacity(Math.floor(right / 2), Math.floor(bottom / 2)),
      };
    }, favicon.toString('base64'));

    expect(opacities).toEqual({ corners: [0, 0, 0, 0], center: 255 });
  });
});
