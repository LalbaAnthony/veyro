import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';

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
});
