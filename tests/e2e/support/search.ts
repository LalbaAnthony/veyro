import type { Page } from '@playwright/test';
import type { E2eArticle } from '../../types/e2e.ts';

// A mocked GET /api/search: the scenarios need results of a known content and paging, which the
// seeded database cannot give, and they would share the rate limit of one address.

// Answers every GET /api/search with the articles `reply` gives for its parameters, and whether more
// pages follow. Returns the parameters of the requests received, in order.
export async function mockSearch(
  page: Page,
  reply: (parameters: URLSearchParams) => { readonly articles: readonly E2eArticle[]; readonly hasMore: boolean },
): Promise<URLSearchParams[]> {
  const requests: URLSearchParams[] = [];
  await page.route('**/api/search?*', async (route) => {
    const parameters = new URL(route.request().url()).searchParams;
    requests.push(parameters);
    const { articles, hasMore } = reply(parameters);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify({ articles, page: Number(parameters.get('page')), hasMore }),
    });
  });
  return requests;
}

// The parameters of a request, for comparisons.
export function searchParameters(parameters: URLSearchParams | undefined): Record<string, string> {
  return Object.fromEntries(parameters ?? []);
}
