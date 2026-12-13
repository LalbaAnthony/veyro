import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEARCH_DEBOUNCE_MS } from '../../../app/search/engine';
import { MAX_SEARCH_PAGE, SEARCH_PAGE_SIZE } from '../../../shared/validation/api';
import { errorResponse } from '../feed/support';
import { createSearchHarness, parametersOf, searchArticles, searchResponse } from './support';

afterEach(() => {
  vi.restoreAllMocks();
});

// A full page of results numbered from `first`.
function fullPage(first: number) {
  return searchArticles(first, SEARCH_PAGE_SIZE);
}

describe('search query (SEARCH-06)', () => {
  it('sends the query 300 ms after the last keystroke', async () => {
    const { engine, scheduler, urls, reply } = createSearchHarness();
    reply(searchResponse(searchArticles(0, 2), 1, false));

    engine.setQuery('ru');
    scheduler.advance(SEARCH_DEBOUNCE_MS - 1);
    engine.setQuery('rust ');
    scheduler.advance(SEARCH_DEBOUNCE_MS - 1);
    expect(urls).toEqual([]);
    scheduler.advance(1);
    await engine.idle();

    expect(urls).toHaveLength(1);
    expect(parametersOf(urls[0])).toEqual({ q: 'rust', page: '1' });
    expect(engine.status.value).toBe('results');
    expect(engine.results.value).toEqual(searchArticles(0, 2));
  });

  it('sends the query at once on submit, and not twice for the same search', async () => {
    const { engine, scheduler, urls, reply } = createSearchHarness();
    reply(searchResponse(searchArticles(0, 2), 1, false));

    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    engine.submit();
    scheduler.advance(SEARCH_DEBOUNCE_MS);
    await engine.idle();

    expect(urls).toHaveLength(1);
  });

  it('never sends a single character, and says so when it is submitted', async () => {
    const { engine, scheduler, urls } = createSearchHarness();

    engine.setQuery(' r ');
    scheduler.advance(SEARCH_DEBOUNCE_MS);
    expect(engine.status.value).toBe('idle');
    engine.submit();
    await engine.idle();

    expect(urls).toEqual([]);
    expect(engine.status.value).toBe('too-short');
  });

  it('counts the characters as the API does, an emoji being one character', async () => {
    const { engine, urls, reply } = createSearchHarness();
    reply(searchResponse([], 1, false));

    engine.setQuery('🦀');
    engine.submit();
    expect(engine.status.value).toBe('too-short');
    engine.setQuery('🦀🦀');
    engine.submit();
    await engine.idle();

    expect(urls).toHaveLength(1);
  });

  it('goes back to the syntax help when the field is emptied, dropping the results', async () => {
    const { engine, reply } = createSearchHarness();
    reply(searchResponse(searchArticles(0, 2), 1, false));
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();

    engine.setQuery('');

    expect(engine.status.value).toBe('idle');
    expect(engine.results.value).toEqual([]);
  });

  it('keeps the previous results until the next search answers, then replaces them', async () => {
    const { engine, reply } = createSearchHarness();
    reply(searchResponse(searchArticles(0, 2), 1, false), searchResponse(searchArticles(10, 1), 1, false));
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    const generation = engine.generation.value;

    engine.setQuery('zig');
    engine.submit();
    expect(engine.status.value).toBe('searching');
    expect(engine.results.value).toEqual(searchArticles(0, 2));
    await engine.idle();

    expect(engine.results.value).toEqual(searchArticles(10, 1));
    expect(engine.generation.value).toBe(generation + 1);
  });

  it('ignores the answer of a search replaced before it came back', async () => {
    const { engine, reply } = createSearchHarness();
    let answerFirst: (response: Response) => void = () => undefined;
    reply(
      new Promise<Response>((resolve) => {
        answerFirst = resolve;
      }),
      searchResponse(searchArticles(10, 1), 1, false),
    );

    engine.setQuery('rust');
    engine.submit();
    engine.setQuery('zig');
    engine.submit();
    answerFirst(searchResponse(searchArticles(0, 2), 1, false));
    await engine.idle();

    expect(engine.results.value).toEqual(searchArticles(10, 1));
  });
});

describe('search results (SEARCH-06, SEARCH-07)', () => {
  it('shows the no-result state, and whether filters narrowed the search (SEARCH-07)', async () => {
    const { engine, reply } = createSearchHarness();
    reply(searchResponse([], 1, false), searchResponse([], 1, false));

    engine.setQuery('nothing');
    engine.submit();
    await engine.idle();
    expect(engine.status.value).toBe('empty');
    expect(engine.filtered.value).toBe(false);

    engine.setFilters({ sources: ['lobsters'], themes: [], language: null });
    await engine.idle();
    expect(engine.status.value).toBe('empty');
    expect(engine.filtered.value).toBe(true);
  });

  it('loads the next pages in order, without listing an article twice', async () => {
    const { engine, urls, reply } = createSearchHarness();
    // The second page repeats the last article of the first: one was collected in between.
    reply(searchResponse(fullPage(0), 1, true), searchResponse(searchArticles(SEARCH_PAGE_SIZE - 1, 3), 2, false));
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();

    engine.loadMore();
    engine.loadMore();
    await engine.idle();
    engine.loadMore();
    await engine.idle();

    expect(urls.map((url) => parametersOf(url)['page'])).toEqual(['1', '2']);
    expect(engine.results.value).toEqual(searchArticles(0, SEARCH_PAGE_SIZE + 2));
    expect(engine.capped.value).toBe(false);
  });

  it('stops at page 25, 500 results, and says that more may exist', async () => {
    const { engine, urls, reply } = createSearchHarness();
    for (let page = 1; page <= MAX_SEARCH_PAGE; page += 1) {
      reply(searchResponse(fullPage((page - 1) * SEARCH_PAGE_SIZE), page, page < MAX_SEARCH_PAGE));
    }
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();

    for (let page = 2; page <= MAX_SEARCH_PAGE + 1; page += 1) {
      engine.loadMore();
      await engine.idle();
    }

    expect(urls).toHaveLength(MAX_SEARCH_PAGE);
    expect(engine.results.value).toHaveLength(MAX_SEARCH_PAGE * SEARCH_PAGE_SIZE);
    expect(engine.capped.value).toBe(true);
  });

  it('keeps the results when the next page fails, and loads it again on Retry', async () => {
    const { engine, reply } = createSearchHarness();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    reply(searchResponse(fullPage(0), 1, true), errorResponse(500, 'internal_error'), searchResponse(searchArticles(SEARCH_PAGE_SIZE, 1), 2, false));
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();

    engine.loadMore();
    await engine.idle();
    expect(engine.more.value).toBe('error');
    expect(engine.results.value).toHaveLength(SEARCH_PAGE_SIZE);
    // Scrolling does not retry a failed page on its own.
    engine.loadMore();
    await engine.idle();
    expect(engine.more.value).toBe('error');

    engine.retry();
    await engine.idle();
    expect(engine.more.value).toBe('idle');
    expect(engine.results.value).toHaveLength(SEARCH_PAGE_SIZE + 1);
  });
});

describe('search filters (SEARCH-04, SEARCH-05)', () => {
  it('sends the chosen filters and nothing of the preferences', async () => {
    const { engine, urls, reply } = createSearchHarness();
    reply(searchResponse([], 1, false));

    engine.setFilters({ sources: ['lobsters', 'linuxfr'], themes: ['dev', 'oss'], language: 'fr' });
    expect(urls).toEqual([]);
    engine.setQuery('noyau');
    engine.submit();
    await engine.idle();

    expect(parametersOf(urls[0])).toEqual({ q: 'noyau', sources: 'lobsters,linuxfr', themes: 'dev,oss', language: 'fr', page: '1' });
  });

  it('applies a change of filters at once to the current query', async () => {
    const { engine, urls, reply } = createSearchHarness();
    reply(searchResponse(searchArticles(0, 2), 1, false), searchResponse(searchArticles(0, 1), 1, false));
    engine.setQuery('rust');
    engine.submit();
    await engine.idle();

    engine.setFilters({ sources: [], themes: ['security'], language: null });
    await engine.idle();
    engine.setFilters({ sources: [], themes: ['security'], language: null });
    await engine.idle();

    expect(urls.map((url) => parametersOf(url))).toEqual([
      { q: 'rust', page: '1' },
      { q: 'rust', themes: 'security', page: '1' },
    ]);
  });
});

describe('search failures (SEARCH-08, NFR-01)', () => {
  it('sends nothing without network, then searches once the network is back (SEARCH-08)', async () => {
    const { engine, urls, reply, setOnline } = createSearchHarness();
    setOnline(false);

    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    expect(engine.status.value).toBe('offline');
    expect(urls).toEqual([]);

    reply(searchResponse(searchArticles(0, 2), 1, false));
    setOnline(true);
    await engine.idle();
    expect(engine.status.value).toBe('results');
    expect(urls).toHaveLength(1);
  });

  it('shows the connection required state when the request fails on the network (SEARCH-08)', async () => {
    const { engine, reply, setOnline } = createSearchHarness();
    reply('offline');

    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    expect(engine.status.value).toBe('offline');
    expect(engine.results.value).toEqual([]);

    reply(searchResponse(searchArticles(0, 2), 1, false));
    setOnline(true);
    await engine.idle();
    expect(engine.status.value).toBe('results');
  });

  it('waits for the delay of the rate limit, then searches again (NFR-01)', async () => {
    const { engine, scheduler, urls, reply } = createSearchHarness();
    reply(errorResponse(429, 'rate_limited', { 'retry-after': '12' }), searchResponse(searchArticles(0, 2), 1, false));

    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    expect(engine.status.value).toBe('rate-limited');
    expect(engine.rateLimitedUntil.value).toBe(scheduler.now() + 12_000);

    scheduler.advance(11_999);
    expect(urls).toHaveLength(1);
    scheduler.advance(1);
    await engine.idle();
    expect(urls).toHaveLength(2);
    expect(engine.status.value).toBe('results');
    expect(engine.rateLimitedUntil.value).toBeNull();
  });

  it('shows the error state on a server error, and searches again on Retry', async () => {
    const { engine, urls, reply } = createSearchHarness();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    reply(errorResponse(503, 'unavailable'), searchResponse(searchArticles(0, 2), 1, false));

    engine.setQuery('rust');
    engine.submit();
    await engine.idle();
    expect(engine.status.value).toBe('error');

    engine.retry();
    await engine.idle();
    expect(urls).toHaveLength(2);
    expect(engine.status.value).toBe('results');
  });
});
