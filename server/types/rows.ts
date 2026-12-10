import type { z } from 'zod';
import type { olderRowSchema, recentRowSchema } from '../validation/rows';

// Article of phase 1 of the feed, with its shuffle key.
export type RecentRow = z.infer<typeof recentRowSchema>;

// Article of phase 2 of the feed, with its publication date to the microsecond.
export type OlderRow = z.infer<typeof olderRowSchema>;
