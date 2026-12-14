import type { FeedAdapter, RegistryEntry } from '../types/aggregator';
import type { SourceId } from '../../shared/types/catalog';
import { HN_MIN_POINTS, HN_WINDOW_MS } from './filters';

// Collection registry (docs/architecture.md, "Collection registry"). 60 minutes for every source:
// none publishes a stricter limit for hourly use; Hacker News via Algolia documents 10,000 requests
// per hour per IP address.
const DEFAULT_INTERVAL_MINUTES = 60;

function feed(sourceId: SourceId, endpoint: RegistryEntry['endpoint'], adapter: FeedAdapter): RegistryEntry {
  return { sourceId, endpoint, adapter, minIntervalMinutes: DEFAULT_INTERVAL_MINUTES };
}

// Stories with at least 250 points published within the last 72 hours (SRC-02).
function hackerNewsEndpoint(now: Date): string {
  const url = new URL('https://hn.algolia.com/api/v1/search_by_date');
  url.searchParams.set('tags', 'story');
  url.searchParams.set('numericFilters', `points>=${HN_MIN_POINTS},created_at_i>${Math.floor((now.getTime() - HN_WINDOW_MS) / 1000)}`);
  url.searchParams.set('hitsPerPage', '100');
  return url.href;
}

// The URL to request for a collection at `now`.
export function endpointAt(entry: RegistryEntry, now: Date): string {
  return typeof entry.endpoint === 'string' ? entry.endpoint : entry.endpoint(now);
}

export const REGISTRY: readonly RegistryEntry[] = [
  feed('hacker-news', hackerNewsEndpoint, 'hn-algolia'),
  feed('lobsters', 'https://lobste.rs/hottest.json', 'lobsters'),
  feed('dev-community', 'https://dev.to/api/articles?top=3&per_page=100', 'forem'),
  // <link> is the external article, <comments> the discussion (SRC-05).
  feed('journal-du-hacker', 'https://www.journalduhacker.net/rss', 'rss'),
  feed('ars-technica', 'https://feeds.arstechnica.com/arstechnica/technology-lab', 'rss'),
  // Serves RSS 2.0 despite the extension.
  feed('the-register', 'https://www.theregister.com/headlines.atom', 'rss'),
  feed('techcrunch', 'https://techcrunch.com/feed/', 'rss'),
  // Serves Atom despite the path.
  feed('the-verge', 'https://www.theverge.com/rss/index.xml', 'atom'),
  feed('le-monde-informatique', 'https://www.lemondeinformatique.fr/flux-rss/thematique/toutes-les-actualites/rss.xml', 'rss'),
  feed('zdnet-fr', 'https://www.zdnet.fr/feeds/rss/actualites/', 'rss'),
  feed('linuxfr', 'https://linuxfr.org/news.atom', 'atom'),
  feed('cert-fr', 'https://www.cert.ssi.gouv.fr/feed/', 'rss'),
  feed('krebs-on-security', 'https://krebsonsecurity.com/feed/', 'rss'),
  feed('simon-willison', 'https://simonwillison.net/atom/everything/', 'atom'),
  feed('github-blog', 'https://github.blog/feed/', 'rss'),
  feed('infoq', 'https://feed.infoq.com/', 'rss'),
  feed('korben', 'https://korben.info/feed', 'rss'),
  feed('developpez', 'https://www.developpez.com/index/rss', 'rss'),
  feed('wordpress-news', 'https://wordpress.org/news/feed/', 'rss'),
];
