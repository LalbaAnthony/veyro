import { describe, expect, it } from 'vitest';
import { articleIdFromKey, identifyArticleUrl, normalizeArticleUrl } from '../../../../shared/text/url';

async function idOf(url: string): Promise<string | undefined> {
  return (await identifyArticleUrl(url))?.id;
}

describe('article identity (ART-03, ART-04)', () => {
  it.each([
    [
      'an Atom feed link with tracking parameters and a fragment',
      [
        'https://www.theverge.com/news/842113/apple-vision-pro',
        'https://www.theverge.com/news/842113/apple-vision-pro?utm_source=rss&utm_medium=feed&utm_campaign=main#comments',
        'http://theverge.com/news/842113/apple-vision-pro/',
        'HTTPS://WWW.THEVERGE.COM/news/842113/apple-vision-pro',
      ],
    ],
    [
      'a Hacker News discussion page',
      [
        'https://news.ycombinator.com/item?id=42',
        'https://news.ycombinator.com/item?id=42&ref=hn',
        'http://news.ycombinator.com/item?id=42#reply',
      ],
    ],
    [
      'a blog post shared from social networks',
      [
        'https://github.blog/news-insights/product-news/copilot-workspace/',
        'https://github.blog/news-insights/product-news/copilot-workspace?fbclid=IwAR0Zq3',
        'https://github.blog/news-insights/product-news/copilot-workspace/?gclid=Cj0KCQ&utm_content=ad',
      ],
    ],
    [
      'a link from a newsletter',
      ['https://korben.info/linux-6-18.html', 'https://korben.info/linux-6-18.html?mc_cid=4f2a&mc_eid=9b1c'],
    ],
    [
      'a link from a tweet',
      [
        'https://simonwillison.net/2026/Dec/9/llm-tools/',
        'https://simonwillison.net/2026/Dec/9/llm-tools/?ref_src=twsrc%5Etfw',
        'https://www.simonwillison.net/2026/Dec/9/llm-tools',
      ],
    ],
    ['parameters in another order', ['https://www.infoq.com/news/?page=2&lang=en', 'https://infoq.com/news?lang=en&page=2']],
    ['tracking parameters in upper case', ['https://arstechnica.com/ai/2026/12/x/', 'https://arstechnica.com/ai/2026/12/x/?UTM_Source=feedly']],
    ['explicit default ports', ['https://example.org:443/a', 'https://example.org/a', 'http://example.org:80/a']],
    ['the root page', ['https://example.org', 'https://example.org/', 'http://www.example.org/#top']],
  ])('gives the same identifier to every variant of %s', async (_label, variants) => {
    const ids = await Promise.all(variants.map(idOf));
    expect(ids[0]).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(new Set(ids).size).toBe(1);
  });

  it.each([
    ['another path', 'https://example.org/a', 'https://example.org/b'],
    ['a path in another case', 'https://example.org/Article', 'https://example.org/article'],
    ['another parameter value', 'https://news.ycombinator.com/item?id=42', 'https://news.ycombinator.com/item?id=43'],
    ['a non-default port', 'https://example.org/a', 'https://example.org:8443/a'],
    ['another subdomain', 'https://blog.example.org/a', 'https://example.org/a'],
  ])('gives different identifiers to URLs with %s', async (_label, left, right) => {
    expect(await idOf(left)).not.toBe(await idOf(right));
  });

  it('keeps the identifier of a given URL stable across versions (ART-04)', async () => {
    // Computed independently with Node's crypto module: SHA-256 of the key, first 16 bytes in base64url.
    expect(await articleIdFromKey('example.com/')).toBe('c9mG4AkGXxgsELy2pF2z1g');
    expect(await idOf('https://www.example.com/#top')).toBe('c9mG4AkGXxgsELy2pF2z1g');
    expect(await idOf('https://news.ycombinator.com/item?id=42&utm_source=x')).toBe('zaBsLLC08eLMVR-jYN9vQA');
    expect(await idOf('https://linuxfr.org/news/sortie-de-linux-6-18/')).toBe('BTjB2QHaAK0VHWabmcJ0TA');
  });
});

describe('normalizeArticleUrl (ART-01, ART-03)', () => {
  it('cleans the URL of the original without changing its scheme, host or path', () => {
    expect(
      normalizeArticleUrl('https://www.theverge.com/news/1/x/?utm_source=rss&b=2&a=1&fbclid=Iw#comments')?.url,
    ).toBe('https://www.theverge.com/news/1/x/?a=1&b=2');
  });

  it('keeps the encoding and the relative order of repeated parameters', () => {
    expect(normalizeArticleUrl('https://example.org/s?tag=b&q=a%20b&tag=a')?.url).toBe(
      'https://example.org/s?q=a%20b&tag=b&tag=a',
    );
  });

  it('builds the deduplication key without scheme, www, default port or trailing slash', () => {
    expect(normalizeArticleUrl('http://www.Example.org:80/a/b/?z=1&y=2#frag')?.dedupKey).toBe('example.org/a/b?y=2&z=1');
    expect(normalizeArticleUrl('https://example.org:8443/')?.dedupKey).toBe('example.org:8443/');
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.org/file.txt',
    'mailto:someone@example.org',
    '/relative/path',
    'not a url',
    '',
  ])('rejects %j, which is not an http or https URL', async (raw) => {
    expect(normalizeArticleUrl(raw)).toBeNull();
    expect(await identifyArticleUrl(raw)).toBeNull();
  });
});
