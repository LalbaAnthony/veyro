import { defineEventHandler, getQuery, setResponseHeader, setResponseStatus } from 'h3';
import { getDatabase } from '../db/client';
import { runApiHandler } from '../http/api';
import { readSearchPage } from '../search/page';
import type { Database } from '../types/db';
import { parseSearchQuery } from '../validation/request';

// GET /api/search: one page of search results. The query string is never logged.
export function createSearchHandler(database: () => Database) {
  return defineEventHandler(async (event) => {
    const result = await runApiHandler(event.path, async () => readSearchPage(database(), parseSearchQuery(getQuery(event))));
    setResponseStatus(event, result.status);
    setResponseHeader(event, 'cache-control', 'no-store');
    return result.body;
  });
}

export default createSearchHandler(getDatabase);
