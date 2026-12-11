import type { ShallowRef } from 'vue';
import type { FeedEngine } from '../../../app/types/feed';
import type { VeyroDatabase } from '../../../app/types/storage';
import type { FeedRequest, FilterPreferences } from '../../../shared/types/api';

// A reply of the fake feed server: a response or a network failure, now or later.
export type FeedReply = Response | 'offline' | Promise<Response | 'offline'>;

// A reply given once the test resolves it.
export interface DeferredReply {
  readonly reply: Promise<Response | 'offline'>;
  readonly resolve: (reply: Response | 'offline') => void;
}

// Timers driven by the test instead of the clock.
export interface ManualScheduler {
  readonly now: () => number;
  readonly setTimeout: (callback: () => void, delayMs: number) => number;
  readonly clearTimeout: (handle: number) => void;
  // Moves the time forward, running the timers that fall due on the way.
  readonly advance: (ms: number) => void;
}

// A feed engine on a fresh database, a fake feed server and a manual clock.
export interface FeedHarness {
  readonly engine: FeedEngine;
  readonly database: VeyroDatabase;
  readonly preferences: ShallowRef<FilterPreferences>;
  readonly scheduler: ManualScheduler;
  // Requests received by the fake server, in order.
  readonly requests: readonly FeedRequest[];
  // Replies to the next requests, in order.
  readonly reply: (...replies: readonly FeedReply[]) => void;
  // Requests that arrived with no reply left: answered as a network failure.
  readonly unanswered: () => number;
  readonly setVisible: (visible: boolean) => void;
  readonly goOnline: () => void;
  readonly close: () => Promise<void>;
}
