import type { FeedAdapter, RegistryEntry } from '../types/aggregator';
import type { SourceId } from '../../shared/types/catalog';

// Collection registry (docs/architecture.md, "Collection registry"). 60 minutes for every source:
// none publishes a stricter limit for hourly use.
const DEFAULT_INTERVAL_MINUTES = 60;

function feed(sourceId: SourceId, endpoint: string, adapter: FeedAdapter): RegistryEntry {
  return { sourceId, endpoint, adapter, minIntervalMinutes: DEFAULT_INTERVAL_MINUTES };
}

export const REGISTRY: readonly RegistryEntry[] = [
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
];
