import { describe, expect, it } from 'vitest';
import { clampPublicationDate, htmlToText, normalizeFeedItem, truncateOnWord } from '../../../../server/aggregator/normalize';
import type { FeedItem } from '../../../../server/types/feed';
import { characterCount } from '../../../../shared/text/length';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const CONTEXT = { baseUrl: 'https://example.com/feed.xml', now: NOW };

function item(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    link: 'https://example.com/post',
    title: 'Title',
    summaryHtml: null,
    contentHtml: null,
    published: '2026-12-09T08:00:00Z',
    discussionLink: null,
    popularity: null,
    ...overrides,
  };
}

describe('htmlToText', () => {
  it('strips tags, comments and scripts, and decodes entities (ART-01)', () => {
    expect(htmlToText('<p>Caf&eacute; <b>cr&#232;me</b></p><!-- hidden --><script>alert(1)</script><style>p{}</style>')).toBe('Café crème');
  });

  it('separates the words of two blocks and collapses whitespace', () => {
    expect(htmlToText('<p>first</p><p>second</p>\n\t<br/>third')).toBe('first second third');
  });

  it('strips a tag whose attribute contains ">"', () => {
    expect(htmlToText('<a title="a > b" href="/x">link</a>')).toBe('link');
  });

  it('keeps an escaped tag as text', () => {
    expect(htmlToText('the &lt;video&gt; element')).toBe('the <video> element');
  });
});

describe('truncateOnWord', () => {
  it('keeps a text of at most 500 characters', () => {
    const text = 'a'.repeat(500);
    expect(truncateOnWord(text)).toBe(text);
  });

  it('cuts on the last whole word and appends an ellipsis, within 500 characters (ART-01)', () => {
    const text = `${'word '.repeat(99)}lastword more`;
    const excerpt = truncateOnWord(text);
    expect(characterCount(excerpt)).toBeLessThanOrEqual(500);
    expect(excerpt).toBe(`${'word '.repeat(99).trimEnd()}…`);
  });

  it('keeps a word that ends exactly at the limit', () => {
    expect(truncateOnWord('abcd efgh ijkl', 10)).toBe('abcd efgh…');
  });

  it('counts characters, not UTF-16 units', () => {
    const excerpt = truncateOnWord(`${'😀'.repeat(300)} ${'😀'.repeat(300)}`);
    expect(excerpt).toBe(`${'😀'.repeat(300)}…`);
  });

  it('cuts a single long word', () => {
    expect(truncateOnWord('a'.repeat(600))).toBe(`${'a'.repeat(499)}…`);
  });
});

describe('clampPublicationDate', () => {
  it('keeps a past date of the source (ART-02)', () => {
    expect(clampPublicationDate('Wed, 09 Dec 2026 18:49:53 +0100', NOW)).toEqual(new Date('2026-12-09T17:49:53.000Z'));
  });

  it.each([null, 'not a date', '2026-12-11T00:00:00Z'])('replaces %s with the collection date (ART-02)', (published) => {
    expect(clampPublicationDate(published, NOW)).toBe(NOW);
  });
});

describe('normalizeFeedItem', () => {
  it('builds an article from an item', () => {
    expect(
      normalizeFeedItem(
        item({ title: 'AT&amp;T <em>news</em>', summaryHtml: '<p>Summary</p>', discussionLink: 'https://example.com/post#comments', popularity: 12 }),
        CONTEXT,
      ),
    ).toEqual({
      url: 'https://example.com/post',
      discussionUrl: 'https://example.com/post#comments',
      title: 'AT&T news',
      excerpt: 'Summary',
      publishedAt: new Date('2026-12-09T08:00:00Z'),
      popularity: 12,
    });
  });

  it('falls back to the content when the summary is empty', () => {
    expect(normalizeFeedItem(item({ summaryHtml: '<p> </p>', contentHtml: '<p>Full content</p>' }), CONTEXT)?.excerpt).toBe('Full content');
  });

  it('has no excerpt when the source provides none (ART-01)', () => {
    expect(normalizeFeedItem(item(), CONTEXT)?.excerpt).toBeNull();
  });

  it('resolves relative links against the feed URL', () => {
    expect(normalizeFeedItem(item({ link: '/news/1', discussionLink: 'comments/1' }), CONTEXT)).toMatchObject({
      url: 'https://example.com/news/1',
      discussionUrl: 'https://example.com/comments/1',
    });
  });

  it.each([null, 'javascript:alert(1)', 'ftp://example.com/file', 'http://[invalid'])('rejects an item linking to %s (ART-01)', (link) => {
    expect(normalizeFeedItem(item({ link }), CONTEXT)).toBeNull();
  });

  it.each([null, '', '<p> </p>'])('rejects an item whose title is %j', (title) => {
    expect(normalizeFeedItem(item({ title }), CONTEXT)).toBeNull();
  });

  it('drops a discussion link that is not http(s)', () => {
    expect(normalizeFeedItem(item({ discussionLink: 'mailto:someone@example.com' }), CONTEXT)?.discussionUrl).toBeNull();
  });
});
