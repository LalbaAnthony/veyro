import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { e2eArticle, e2eArticles, expectCurrent, feedPage, mockFeed, storedIds, title } from './support/feed.ts';
import type { E2eArticle } from '../types/e2e.ts';

// The feed screen, against a mocked POST /api/feed: English interface, articles numbered
// from 0 in the order of the session.

const SESSION = e2eArticles(0, 12);
const WHEEL_PAUSE_MS = 400;
// A swipe covers half the screen, in ten moves.
const SWIPE_SHARE = 0.5;
const SWIPE_MOVES = 10;

test.use({ locale: 'en-US' });

// A session of `articles`, then nothing: every page after the first is empty.
function oneSession(page: Page, articles: readonly E2eArticle[] = SESSION) {
  return mockFeed(page, (request) => (request.cursor === null ? feedPage(articles, null) : feedPage([], null)));
}

// The cover of an article: only the current one and its neighbors are in the page.
function cover(page: Page, article: E2eArticle): Locator {
  return page.getByRole('article').filter({ has: title(page, article) });
}

// A finger swipe over the cover: touch events where the browser takes them from the test
// (Chromium), a scroll of the container otherwise, which snaps the same way.
async function swipe(page: Page, browserName: string, direction: 'up' | 'down'): Promise<void> {
  const size = page.viewportSize();
  if (size === null) {
    throw new Error('The swipe needs a viewport.');
  }
  const x = Math.round(size.width / 2);
  const y = Math.round(size.height / 2);
  if (browserName === 'chromium') {
    const session = await page.context().newCDPSession(page);
    const distance = (direction === 'up' ? -1 : 1) * Math.round(size.height * SWIPE_SHARE);
    const start = y - distance / 2;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
    for (let move = 1; move <= SWIPE_MOVES; move += 1) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: start + (distance * move) / SWIPE_MOVES }],
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    return;
  }
  await page.evaluate(
    ({ pointX, pointY, sign }) => {
      let element = document.elementFromPoint(pointX, pointY);
      while (element !== null && getComputedStyle(element).overflowY !== 'auto') {
        element = element.parentElement;
      }
      if (element === null) {
        throw new Error('No scroll container under the cover.');
      }
      element.scrollBy({ top: sign * element.clientHeight, behavior: 'smooth' });
    },
    { pointX: x, pointY: y, sign: direction === 'up' ? 1 : -1 },
  );
}

// The feed container takes a height that is not a whole number of CSS pixels, as on a screen whose
// device pixel ratio does not divide its height (2.625 on a Pixel 9, for instance).
async function useFractionalFeedHeight(page: Page): Promise<void> {
  const size = page.viewportSize();
  if (size === null) {
    throw new Error('The feed needs a viewport.');
  }
  await page.evaluate(
    ({ pointX, pointY }) => {
      let element = document.elementFromPoint(pointX, pointY);
      while (element !== null && getComputedStyle(element).overflowY !== 'auto') {
        element = element.parentElement;
      }
      if (!(element instanceof HTMLElement)) {
        throw new Error('No scroll container under the cover.');
      }
      element.style.height = 'calc(100% - 0.4px)';
    },
    { pointX: Math.round(size.width / 2), pointY: Math.round(size.height / 2) },
  );
}

test.describe('feed navigation', () => {
  test('swipes up to the next article and down to the previous one, one at a time (FEED-09)', async ({
    page,
    browserName,
    hasTouch,
  }) => {
    test.skip(!hasTouch, 'Touch devices only.');
    const [first, second, third] = SESSION;
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('The session needs three articles.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);

    await swipe(page, browserName, 'up');
    await expectCurrent(page, second);
    await swipe(page, browserName, 'up');
    await expectCurrent(page, third);
    await swipe(page, browserName, 'down');
    await expectCurrent(page, second);

    await cover(page, second).getByRole('button', { name: 'Next' }).click();
    await expectCurrent(page, third);
    await cover(page, third).getByRole('button', { name: 'Previous' }).click();
    await expectCurrent(page, second);
  });

  test('keeps following the swipes when the covers are not a whole number of pixels high (FEED-09)', async ({
    page,
    browserName,
    hasTouch,
  }) => {
    test.skip(!hasTouch, 'Touch devices only.');
    const [first, ...ahead] = SESSION;
    if (first === undefined || ahead.length < 6) {
      throw new Error('The session needs seven articles.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);
    await useFractionalFeedHeight(page);

    for (const article of ahead.slice(0, 6)) {
      await swipe(page, browserName, 'up');
      await expectCurrent(page, article);
    }
  });

  test('moves one article per wheel gesture on desktop (FEED-10)', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'Desktop only.');
    const [first, second, third] = SESSION;
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('The session needs three articles.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);
    const box = await title(page, first).boundingBox();
    if (box === null) {
      throw new Error('The title has no box.');
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

    // A trackpad gesture: many small deltas in a row.
    for (let event = 0; event < 8; event += 1) {
      await page.mouse.wheel(0, 40);
    }
    await expectCurrent(page, second);
    await expect(title(page, third)).not.toBeInViewport();

    await page.waitForTimeout(WHEEL_PAUSE_MS);
    await page.mouse.wheel(0, 120);
    await expectCurrent(page, third);
    await page.waitForTimeout(WHEEL_PAUSE_MS);
    await page.mouse.wheel(0, -120);
    await expectCurrent(page, second);
  });

  test('moves with the arrow keys, Page Up and Page Down, and Previous and Next on desktop (FEED-10)', async ({
    page,
    hasTouch,
  }) => {
    test.skip(hasTouch, 'Desktop only.');
    const [first, second, third] = SESSION;
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('The session needs three articles.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);

    await page.keyboard.press('ArrowDown');
    await expectCurrent(page, second);
    await page.keyboard.press('PageDown');
    await expectCurrent(page, third);
    await page.keyboard.press('ArrowUp');
    await expectCurrent(page, second);
    await page.keyboard.press('PageUp');
    await expectCurrent(page, first);

    // From 1024 px, the buttons beside the cover replace those of the cover.
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next' }).click();
    await expectCurrent(page, second);
    await page.getByRole('button', { name: 'Previous' }).click();
    await expectCurrent(page, first);
  });
});

test.describe('feed session', () => {
  test('marks the current article seen after 2 seconds, and not the next one (FEED-08)', async ({ page }) => {
    const [first, second] = SESSION;
    if (first === undefined || second === undefined) {
      throw new Error('The session needs two articles.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);
    const shownAt = Date.now();
    expect(await storedIds(page, 'seen')).toEqual([]);

    await expect.poll(() => storedIds(page, 'seen'), { timeout: 5000 }).toEqual([first.id]);
    expect(Date.now() - shownAt).toBeGreaterThanOrEqual(1500);
    expect(await storedIds(page, 'seen')).not.toContain(second.id);
  });

  test('shows the end screen, and Refresh starts a new session (FEED-12)', async ({ page }) => {
    const firstSession = e2eArticles(0, 2);
    const nextSession = e2eArticles(10, 3);
    const [first, second] = firstSession;
    const [renewed] = nextSession;
    if (first === undefined || second === undefined || renewed === undefined) {
      throw new Error('The sessions need articles.');
    }
    let sessions = 0;
    const requests = await mockFeed(page, (request) => {
      if (request.cursor !== null) {
        return feedPage([], null);
      }
      sessions += 1;
      return feedPage(sessions === 1 ? firstSession : nextSession, null);
    });
    await page.goto('/');
    await expectCurrent(page, first);

    await page.keyboard.press('ArrowDown');
    await expectCurrent(page, second);
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('heading', { level: 2, name: 'You’ve seen it all.' })).toBeInViewport();

    await page.getByRole('button', { name: 'Refresh' }).click();
    await expectCurrent(page, renewed);
    const starts = requests.filter((request) => request.cursor === null);
    expect(starts).toHaveLength(2);
    expect(starts[1]?.session.seed).not.toBe(starts[0]?.session.seed);
  });
});

test.describe('feed loading', () => {
  test('shows the next article in place of Loading when the page arrives (FEED-11)', async ({ page }) => {
    const firstPage = e2eArticles(0, 2);
    const secondPage = e2eArticles(2, 3);
    const [first, second] = firstPage;
    const [third] = secondPage;
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('The pages need articles.');
    }
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await mockFeed(page, async (request) => {
      if (request.cursor === null) {
        return feedPage(firstPage, 'cursor-1');
      }
      await released;
      return feedPage(secondPage, null);
    });
    await page.goto('/');
    await expectCurrent(page, first);
    await page.keyboard.press('ArrowDown');
    await expectCurrent(page, second);
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('heading', { level: 2, name: 'Loading…' })).toBeInViewport();

    release();

    await expectCurrent(page, third);
    await page.keyboard.press('ArrowUp');
    await expectCurrent(page, second);
  });
});

test.describe('article cover', () => {
  test('shows the popularity gauge after the date (FEED-17)', async ({ page }) => {
    const article = { ...e2eArticle(0), popularity: 2 as const };
    await oneSession(page, [article]);
    await page.goto('/');
    await expectCurrent(page, article);

    const dateLine = cover(page, article).locator('p', { has: page.locator('time') });
    await expect(dateLine.getByRole('img', { name: 'Popularity: 2 of 3' })).toBeVisible();
  });

  test('shows no gauge for an article without popularity (FEED-17)', async ({ page }) => {
    const article = { ...e2eArticle(0), popularity: null };
    await oneSession(page, [article]);
    await page.goto('/');
    await expectCurrent(page, article);

    await expect(cover(page, article).locator('time')).toBeVisible();
    await expect(cover(page, article).getByRole('img', { name: /^Popularity/ })).toHaveCount(0);
  });
});

test.describe('article actions', () => {
  test('opens the original in a new tab and marks the article seen at once (ART-06)', async ({ page, context }) => {
    const [first] = SESSION;
    if (first === undefined) {
      throw new Error('The session needs an article.');
    }
    await context.route('https://example.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Original</title>' }),
    );
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);

    const link = cover(page, first).getByRole('link', { name: 'Open article' });
    await expect(link).toHaveAttribute('href', first.url);
    await expect(link).toHaveAttribute('target', '_blank');
    const popup = page.waitForEvent('popup');
    await link.click();
    await popup;

    await expect.poll(() => storedIds(page, 'seen'), { timeout: 1500 }).toEqual([first.id]);
    expect(await storedIds(page, 'history')).toEqual([first.id]);
  });

  test('stores a favorite and removes it on a second press (ART-07)', async ({ page }) => {
    const [first] = SESSION;
    if (first === undefined) {
      throw new Error('The session needs an article.');
    }
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);
    const favorite = cover(page, first).getByRole('button', { name: 'Favorite' });

    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => storedIds(page, 'favorites')).toEqual([first.id]);

    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => storedIds(page, 'favorites')).toEqual([]);
  });

  test('copies the link with a notice when native sharing is unavailable (ART-08)', async ({ page }) => {
    const [first] = SESSION;
    if (first === undefined) {
      throw new Error('The session needs an article.');
    }
    await page.addInitScript(() => {
      Reflect.deleteProperty(Navigator.prototype, 'share');
      navigator.clipboard.writeText = (text: string) => {
        document.documentElement.setAttribute('data-copied', text);
        return Promise.resolve();
      };
    });
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, first);

    await cover(page, first).getByRole('button', { name: 'Share' }).click();

    await expect(page.getByText('Link copied.')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-copied', first.url);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByText('Link copied.')).toBeHidden();
  });

  test('shows the link in a selected field when copying fails too (ART-08)', async ({ page }) => {
    const article = e2eArticle(0);
    await page.addInitScript(() => {
      Reflect.deleteProperty(Navigator.prototype, 'share');
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    });
    await oneSession(page);
    await page.goto('/');
    await expectCurrent(page, article);

    await cover(page, article).getByRole('button', { name: 'Share' }).click();

    const field = page.getByRole('textbox', { name: 'Copy this link:' });
    await expect(field).toHaveValue(article.url);
    await expect(field).toBeFocused();
  });
});
