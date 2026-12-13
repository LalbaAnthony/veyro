import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';
import type { E2eArticle, E2eFeedReply, E2eFeedRequest } from '../../types/e2e.ts';

// A mocked POST /api/feed: the feed scenarios need sessions that end, fail or wait on demand, which
// the seeded database cannot give. Synthetic articles, written to read like the real sources.

const HOUR_MS = 60 * 60 * 1000;

const ARTICLES: readonly Omit<E2eArticle, 'id' | 'publishedAt'>[] = [
  {
    url: 'https://example.org/hn/sqlite-wal2',
    discussionUrl: 'https://news.ycombinator.com/item?id=1',
    sourceId: 'hacker-news',
    title: 'SQLite’s WAL2 mode lands in the main branch after six years',
    excerpt:
      'The second write-ahead log mode lets checkpoints run without blocking writers. This post walks through the design, the benchmarks against WAL, and what changes for applications that already tune checkpoint intervals by hand.',
    popularity: 3,
  },
  {
    url: 'https://example.org/jdh/postgres-18',
    discussionUrl: 'https://www.journalduhacker.net/s/1',
    sourceId: 'journal-du-hacker',
    title: 'PostgreSQL 18 : ce que change l’I/O asynchrone pour les gros scans',
    excerpt:
      'Retour d’expérience sur une base de 2 To migrée la semaine dernière : les lectures séquentielles gagnent près de 40 %, les index ne bougent pas, et deux paramètres méritent d’être revus avant la mise en production.',
    popularity: null,
  },
  {
    url: 'https://example.org/krebs/sim-swap',
    discussionUrl: null,
    sourceId: 'krebs-on-security',
    title: 'Inside a SIM-swapping crew that targeted crypto exchange employees',
    excerpt: null,
    popularity: 1,
  },
  {
    url: 'https://example.org/willison/llm-evals',
    discussionUrl: null,
    sourceId: 'simon-willison',
    title: 'Notes on running evals for a prompt that has to stay boring',
    excerpt:
      'A small harness, a spreadsheet of expected outputs and one rule: every regression gets a test case before it gets a fix.',
    popularity: null,
  },
  {
    url: 'https://example.org/linuxfr/kernel',
    discussionUrl: 'https://linuxfr.org/news/1#comments',
    sourceId: 'linuxfr',
    title: 'Sortie du noyau Linux 6.19',
    excerpt:
      'Au menu de cette version : l’ordonnanceur extensible gagne de nouveaux points d’accroche, Rust entre dans deux pilotes réseau et la prise en charge des processeurs RISC-V progresse.',
    popularity: null,
  },
  {
    url: 'https://example.org/register/datacenter',
    discussionUrl: null,
    sourceId: 'the-register',
    title: 'Datacenter operator blames squirrel for 40-minute outage, again',
    excerpt: 'The rodent, the operator insists, was a different squirrel this time.',
    popularity: null,
  },
];

// The article numbered `n`, published `n` hours ago; the content cycles through the samples above.
export function e2eArticle(n: number): E2eArticle {
  const sample = ARTICLES[n % ARTICLES.length];
  if (sample === undefined) {
    throw new Error('No sample article.');
  }
  return {
    ...sample,
    id: `e2e${String(n).padStart(19, '0')}`,
    url: `${sample.url}-${String(n)}`,
    publishedAt: new Date(Date.now() - n * HOUR_MS).toISOString(),
  };
}

export function e2eArticles(first: number, count: number): E2eArticle[] {
  return Array.from({ length: count }, (_, offset) => e2eArticle(first + offset));
}

export function feedPage(articles: readonly E2eArticle[], nextCursor: string | null): E2eFeedReply {
  return { status: 200, body: { asOf: new Date().toISOString(), articles, nextCursor } };
}

export function feedError(status: number, code: string, headers: Readonly<Record<string, string>> = {}): E2eFeedReply {
  return { status, body: { error: { code, message: 'Mocked error.' } }, headers };
}

// Answers every POST /api/feed with what `reply` gives for its body, once its promise resolves for a
// delayed answer; `null` leaves the request pending, `'offline'` fails it as a network error.
// Returns the requests received.
export async function mockFeed(
  page: Page,
  reply: (request: E2eFeedRequest, index: number) => E2eFeedReply | Promise<E2eFeedReply> | 'offline' | null,
): Promise<E2eFeedRequest[]> {
  const requests: E2eFeedRequest[] = [];
  await page.route('**/api/feed', async (route) => {
    const request: E2eFeedRequest = feedRequestSchema.parse(route.request().postDataJSON());
    requests.push(request);
    const answer = await reply(request, requests.length - 1);
    if (answer === null) {
      return;
    }
    if (answer === 'offline') {
      await route.abort('internetdisconnected');
      return;
    }
    await route.fulfill({
      status: answer.status,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store', ...answer.headers },
      body: JSON.stringify(answer.body),
    });
  });
  return requests;
}

const feedRequestSchema = z.object({
  session: z.object({ seed: z.string(), asOf: z.string().nullable() }),
  cursor: z.string().nullable(),
  exclude: z.array(z.string()),
});

// The title of an article on its cover.
export function title(page: Page, article: E2eArticle): Locator {
  return page.getByRole('heading', { level: 2, name: article.title, exact: true });
}

// The cover of the article is on screen and the feed has settled on it: the neighbors are inert.
export async function expectCurrent(page: Page, article: E2eArticle): Promise<void> {
  await expect(title(page, article)).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('[inert]', { has: title(page, article) })).toHaveCount(0);
}

// Keys of an IndexedDB store of the app; the app must have opened the database first, or this
// would create it without its stores.
export function storedIds(page: Page, store: 'seen' | 'history' | 'favorites' | 'queue'): Promise<string[]> {
  return page.evaluate(
    (name) =>
      new Promise<string[]>((resolve, reject) => {
        const opening = indexedDB.open('veyro');
        opening.onerror = () => {
          reject(new Error(`Cannot open the database: ${String(opening.error)}`));
        };
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database.transaction(name).objectStore(name).getAllKeys();
          reading.onerror = () => {
            database.close();
            reject(new Error(`Cannot read ${name}: ${String(reading.error)}`));
          };
          reading.onsuccess = () => {
            database.close();
            resolve(reading.result.map(String));
          };
        };
      }),
    store,
  );
}
