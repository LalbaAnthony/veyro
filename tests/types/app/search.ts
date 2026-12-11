import type { SearchEngine } from '../../../app/types/search';
import type { ManualScheduler } from './feed';

// A reply of the fake search server: a response or a network failure, now or later.
export type SearchReply = Response | 'offline' | Promise<Response | 'offline'>;

// A search engine on a fake search server and a manual clock.
export interface SearchHarness {
  readonly engine: SearchEngine;
  readonly scheduler: ManualScheduler;
  // URLs requested from the fake server, in order.
  readonly urls: readonly string[];
  // Replies to the next requests, in order.
  readonly reply: (...replies: readonly SearchReply[]) => void;
  // Going online also runs the callbacks of the `online` event.
  readonly setOnline: (online: boolean) => void;
}
