import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testFeedArticle } from '../storage/support';

describe('useFeed (FEED-01, NAV-02)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts one feed for the document and gives it to every caller (FEED-01, NAV-02)', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchSpy);
    vi.resetModules();
    const { useFeed } = await import('../../../app/composables/useFeed');

    const feed = useFeed();

    expect(useFeed()).toBe(feed);
    await vi.waitFor(() => {
      expect(feed.loadState.value).toBe('offline');
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
    feed.dispose();
  });

  it('records an article opened on another screen without starting a feed session (ART-06)', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchSpy);
    vi.resetModules();
    const { markSeenElsewhere } = await import('../../../app/composables/useFeed');
    const { veyroDatabase } = await import('../../../app/storage/database');
    const { appendToQueue, readQueuedArticles } = await import('../../../app/storage/queue');
    const { readHistory } = await import('../../../app/storage/history');
    const database = await veyroDatabase();
    const [opened, other] = [testFeedArticle(1), testFeedArticle(2)];
    await appendToQueue(database, [opened, other]);

    await markSeenElsewhere(opened);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await database.getAll('seen')).map((record) => record.id)).toEqual([opened.id]);
    expect((await readHistory(database)).map((record) => record.id)).toEqual([opened.id]);
    expect((await readQueuedArticles(database)).map((article) => article.id)).toEqual([other.id]);
    // The feed of the previous test keeps its connection: the database cannot be deleted.
    database.close();
  });
});
