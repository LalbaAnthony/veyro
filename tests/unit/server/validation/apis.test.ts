import { describe, expect, it } from 'vitest';
import { parseForemArticles, parseHnSearch, parseLobstersStories } from '../../../../server/validation/apis';

const HIT = { objectID: '1', title: 'Story', url: 'https://example.com/', points: 300, created_at: '2026-12-10T12:00:00Z', created_at_i: 1796904000 };
const STORY = { title: 'Story', url: 'https://example.com/', comments_url: 'https://lobste.rs/s/abc123/story', description: '', created_at: '2026-12-10T12:00:00Z' };
const ARTICLE = { title: 'Article', url: 'https://dev.to/someone/article', description: 'Text', published_timestamp: '2026-12-10T12:00:00Z', public_reactions_count: 50 };

describe('API response parsing', () => {
  it('rejects a body that is not JSON', () => {
    expect(() => parseHnSearch('<html>maintenance</html>')).toThrow(/^Invalid JSON: /);
  });

  it('rejects a response of the wrong shape', () => {
    expect(() => parseHnSearch('[]')).toThrow('Not an Algolia search response: `hits` is missing.');
    expect(() => parseLobstersStories('{"stories":[]}')).toThrow('Not a Lobsters story list: the response is not a JSON array.');
    expect(() => parseForemArticles('{"error":"rate limited"}')).toThrow('Not a Forem article list: the response is not a JSON array.');
  });

  it('skips and counts an invalid item without failing the response', () => {
    expect(parseHnSearch(JSON.stringify({ hits: [HIT, { ...HIT, points: 'many' }] }))).toEqual({ items: [HIT], invalid: 1 });
    expect(parseLobstersStories(JSON.stringify([STORY, { ...STORY, comments_url: null }]))).toEqual({ items: [STORY], invalid: 1 });
    expect(parseForemArticles(JSON.stringify([ARTICLE, 'not an article']))).toEqual({ items: [ARTICLE], invalid: 1 });
  });

  it('accepts a Hacker News story without an external link', () => {
    const ask = { ...HIT, url: null, story_text: '<p>Question</p>' };
    expect(parseHnSearch(JSON.stringify({ hits: [ask] })).items).toEqual([ask]);
  });
});
