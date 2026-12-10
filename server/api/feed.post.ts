import { defineEventHandler, getRequestHeader, getRequestWebStream, setResponseHeader, setResponseStatus } from 'h3';
import { getDatabase } from '../db/client';
import { readFeedPage } from '../feed/page';
import { runApiHandler } from '../http/api';
import { readRequestText } from '../http/body';
import type { Database } from '../types/db';
import { parseFeedRequest } from '../validation/request';

// POST /api/feed: one page of a feed session. Neither the body nor the preferences are logged (P-02).
export function createFeedHandler(database: () => Database, now: () => Date) {
  return defineEventHandler(async (event) => {
    const result = await runApiHandler(event.path, async () => {
      const text = await readRequestText(getRequestWebStream(event), getRequestHeader(event, 'content-length'));
      return readFeedPage(database(), parseFeedRequest(text), now());
    });
    setResponseStatus(event, result.status);
    setResponseHeader(event, 'cache-control', 'no-store');
    return result.body;
  });
}

export default createFeedHandler(getDatabase, () => new Date());
