import { createSearchEngine } from '../../../app/search/engine';
import type { ArticleDto } from '../../../shared/types/api';
import type { SearchHarness, SearchReply } from '../../types/app/search';
import { createManualScheduler } from '../feed/support';
import { testArticle } from '../storage/support';

// Search engine tests: a fake GET /api/search and a manual clock.

// Articles numbered from `first`, as the search returns them: without popularity (FEED-17).
export function searchArticles(first: number, count: number): ArticleDto[] {
  return Array.from({ length: count }, (_, offset) => testArticle(first + offset));
}

export function searchResponse(articles: readonly ArticleDto[], page: number, hasMore: boolean): Response {
  return new Response(JSON.stringify({ articles, page, hasMore }), { status: 200, headers: { 'content-type': 'application/json' } });
}

// The parameters of a requested URL.
export function parametersOf(url: string | undefined): Record<string, string> {
  if (url === undefined) {
    throw new Error('No request was sent.');
  }
  return Object.fromEntries(new URL(url, 'http://localhost').searchParams);
}

export function createSearchHarness(): SearchHarness {
  const scheduler = createManualScheduler();
  const urls: string[] = [];
  const replies: SearchReply[] = [];
  const onlineCallbacks = new Set<() => void>();
  let online = true;

  const fakeFetch: typeof fetch = async (input) => {
    urls.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const reply = await (replies.shift() ?? 'offline');
    if (reply === 'offline') {
      throw new TypeError('Failed to fetch');
    }
    return reply;
  };

  const engine = createSearchEngine({
    fetch: fakeFetch,
    now: scheduler.now,
    scheduler,
    isOnline: () => online,
    onOnline: (callback) => {
      onlineCallbacks.add(callback);
      return () => {
        onlineCallbacks.delete(callback);
      };
    },
  });

  return {
    engine,
    scheduler,
    urls,
    reply: (...next) => {
      replies.push(...next);
    },
    setOnline: (value) => {
      online = value;
      if (value) {
        for (const callback of onlineCallbacks) {
          callback();
        }
      }
    },
  };
}
