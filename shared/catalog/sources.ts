import type { Source } from '../types/catalog';

// Source catalog of the specifications, section 4, in display order. Collection details (endpoints,
// adapters, intervals, filters) live in the server registry.
export const SOURCES = [
  { id: 'hacker-news', name: 'Hacker News', url: 'https://news.ycombinator.com', access: 'api', language: 'en', themes: ['dev', 'news'] },
  { id: 'lobsters', name: 'Lobsters', url: 'https://lobste.rs', access: 'api', language: 'en', themes: ['dev'] },
  { id: 'dev-community', name: 'DEV Community', url: 'https://dev.to', access: 'api', language: 'en', themes: ['dev'] },
  { id: 'journal-du-hacker', name: 'Journal du Hacker', url: 'https://www.journalduhacker.net', access: 'rss', language: 'fr', themes: ['dev', 'oss'] },
  { id: 'ars-technica', name: 'Ars Technica', url: 'https://arstechnica.com', access: 'rss', language: 'en', themes: ['news'] },
  { id: 'the-register', name: 'The Register', url: 'https://www.theregister.com', access: 'rss', language: 'en', themes: ['infra', 'news'] },
  { id: 'techcrunch', name: 'TechCrunch', url: 'https://techcrunch.com', access: 'rss', language: 'en', themes: ['news'] },
  { id: 'the-verge', name: 'The Verge', url: 'https://www.theverge.com', access: 'atom', language: 'en', themes: ['news'] },
  { id: 'le-monde-informatique', name: 'Le Monde Informatique', url: 'https://www.lemondeinformatique.fr', access: 'rss', language: 'fr', themes: ['infra', 'news'] },
  { id: 'zdnet-fr', name: 'ZDNet France', url: 'https://www.zdnet.fr', access: 'rss', language: 'fr', themes: ['infra', 'news'] },
  { id: 'linuxfr', name: 'LinuxFr.org', url: 'https://linuxfr.org', access: 'atom', language: 'fr', themes: ['oss'] },
  { id: 'cert-fr', name: 'CERT-FR (ANSSI)', url: 'https://www.cert.ssi.gouv.fr', access: 'rss', language: 'fr', themes: ['security'] },
  { id: 'krebs-on-security', name: 'Krebs on Security', url: 'https://krebsonsecurity.com', access: 'rss', language: 'en', themes: ['security'] },
  { id: 'simon-willison', name: 'Simon Willison', url: 'https://simonwillison.net', access: 'atom', language: 'en', themes: ['ai', 'dev'] },
  { id: 'github-blog', name: 'GitHub Blog', url: 'https://github.blog', access: 'rss', language: 'en', themes: ['dev'] },
  { id: 'infoq', name: 'InfoQ', url: 'https://www.infoq.com', access: 'rss', language: 'en', themes: ['dev', 'infra'] },
  { id: 'korben', name: 'Korben', url: 'https://korben.info', access: 'rss', language: 'fr', themes: ['news'] },
  { id: 'developpez', name: 'Developpez.com', url: 'https://www.developpez.com', access: 'rss', language: 'fr', themes: ['dev'] },
  { id: 'wordpress-news', name: 'WordPress News', url: 'https://wordpress.org', access: 'rss', language: 'en', themes: ['dev', 'oss'] },
] as const satisfies readonly Source[];

// Looks a source up by an identifier read from an article or a preference, which may be unknown to
// this version of the catalog (SRC-06).
export function findSource(id: string): Source | undefined {
  return SOURCES.find((source) => source.id === id);
}
