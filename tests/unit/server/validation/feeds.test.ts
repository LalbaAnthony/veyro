import { describe, expect, it } from 'vitest';
import { parseAtomFeed, parseRssFeed } from '../../../../server/validation/feeds';

function rss(items: string): string {
  return `<?xml version="1.0"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:slash="http://purl.org/rss/1.0/modules/slash/"><channel><title>Feed</title>${items}</channel></rss>`;
}

function atom(entries: string): string {
  return `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Feed</title>${entries}</feed>`;
}

describe('parseRssFeed', () => {
  it('reads link, title, description, pubDate and comments', () => {
    const result = parseRssFeed(
      rss(`<item><title>A &amp; B</title><link>https://example.com/a</link><description><![CDATA[<p>Hi</p>]]></description>
        <pubDate>Wed, 09 Dec 2026 18:49:53 +0100</pubDate><comments>https://example.com/a#c</comments></item>`),
    );
    expect(result).toEqual({
      items: [
        {
          link: 'https://example.com/a',
          title: 'A & B',
          summaryHtml: '<p>Hi</p>',
          contentHtml: null,
          published: 'Wed, 09 Dec 2026 18:49:53 +0100',
          discussionLink: 'https://example.com/a#c',
          popularity: null,
        },
      ],
      invalid: 0,
    });
  });

  it('reads slash:comments as the popularity (ART-09)', () => {
    const { items } = parseRssFeed(
      rss(`<item><title>A</title><slash:comments>94</slash:comments></item><item><title>B</title><slash:comments>0</slash:comments></item>`),
    );
    expect(items.map((item) => item.popularity)).toEqual([94, 0]);
  });

  it('reads a count that is not a whole number of at most nine digits as no popularity (ART-09)', () => {
    const counts = ['', '-3', '2.5', 'many', '1e3', '1234567890'];
    const { items } = parseRssFeed(rss(counts.map((count) => `<item><title>T</title><slash:comments>${count}</slash:comments></item>`).join('')));
    expect(items.map((item) => item.popularity)).toEqual(counts.map(() => null));
  });

  it('keeps an item whose slash:comments is repeated, without popularity (ART-09)', () => {
    const result = parseRssFeed(rss('<item><title>T</title><slash:comments>1</slash:comments><slash:comments>2</slash:comments></item>'));
    expect(result.invalid).toBe(0);
    expect(result.items.map((item) => item.popularity)).toEqual([null]);
  });

  it('falls back to content:encoded and dc:date', () => {
    const [item] = parseRssFeed(
      rss('<item><title>T</title><link>https://example.com/a</link><content:encoded>Full</content:encoded><dc:date>2026-12-09T08:00:00Z</dc:date></item>'),
    ).items;
    expect(item).toMatchObject({ summaryHtml: null, contentHtml: 'Full', published: '2026-12-09T08:00:00Z' });
  });

  it('decodes numeric character references, leaving escaped entities for the normalization', () => {
    const [item] = parseRssFeed(rss('<item><title>T</title><description>&#60;p&#62;x&amp;lt;y&#60;/p&#62;</description></item>')).items;
    expect(item?.summaryHtml).toBe('<p>x&lt;y</p>');
  });

  it('skips and counts an invalid item without failing the feed', () => {
    const result = parseRssFeed(rss('<item><title>A</title><title>B</title></item><item><title>Valid</title></item>'));
    expect(result.items.map((item) => item.title)).toEqual(['Valid']);
    expect(result.invalid).toBe(1);
  });

  it('reads a feed without items', () => {
    expect(parseRssFeed(rss(''))).toEqual({ items: [], invalid: 0 });
  });

  it('rejects malformed XML', () => {
    expect(() => parseRssFeed('<rss><channel><item></channel></rss>')).toThrow(/Invalid XML/);
  });

  it('rejects an Atom document', () => {
    expect(() => parseRssFeed(atom(''))).toThrow(/Not an RSS 2.0 document/);
  });
});

describe('parseAtomFeed', () => {
  it('reads the alternate link, title, summary and published date', () => {
    const result = parseAtomFeed(
      atom(`<entry><title type="html">A &amp;amp; B</title><link rel="self" href="https://example.com/self"/>
        <link rel="alternate" href="https://example.com/a"/><summary>Short</summary><content type="html">Long</content>
        <published>2026-12-09T08:00:00Z</published><updated>2026-12-10T08:00:00Z</updated></entry>`),
    );
    expect(result).toEqual({
      items: [
        {
          link: 'https://example.com/a',
          title: 'A &amp; B',
          summaryHtml: 'Short',
          contentHtml: 'Long',
          published: '2026-12-09T08:00:00Z',
          discussionLink: null,
          popularity: null,
        },
      ],
      invalid: 0,
    });
  });

  it('falls back to a link without rel and to the updated date', () => {
    const [item] = parseAtomFeed(atom('<entry><title>T</title><link href="https://example.com/a"/><updated>2026-12-10T08:00:00Z</updated></entry>')).items;
    expect(item).toMatchObject({ link: 'https://example.com/a', published: '2026-12-10T08:00:00Z' });
  });

  it('falls back to the first link when none is alternate', () => {
    const [item] = parseAtomFeed(atom('<entry><title>T</title><link rel="related" href="https://example.com/r"/></entry>')).items;
    expect(item?.link).toBe('https://example.com/r');
  });

  it('reads XHTML content as missing', () => {
    const [item] = parseAtomFeed(atom('<entry><title>T</title><content type="xhtml"><div>Hi</div></content></entry>')).items;
    expect(item?.contentHtml).toBeNull();
  });

  it('rejects an RSS document', () => {
    expect(() => parseAtomFeed(rss(''))).toThrow(/Not an Atom 1.0 document/);
  });
});
