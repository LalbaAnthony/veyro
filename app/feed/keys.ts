import type { FeedStep } from '../types/feed';

// FEED-10: the up and down arrow keys and Page Up and Page Down move one article back or forward.
const KEY_STEPS: Readonly<Record<string, FeedStep>> = {
  ArrowDown: 1,
  PageDown: 1,
  ArrowUp: -1,
  PageUp: -1,
};

export function stepForKey(key: string): FeedStep {
  return KEY_STEPS[key] ?? 0;
}
