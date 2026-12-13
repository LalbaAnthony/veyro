import type { z } from 'zod';
import type {
  apiErrorCodeSchema,
  apiErrorSchema,
  articleDtoSchema,
  feedArticleDtoSchema,
  feedCursorSchema,
  feedRequestSchema,
  feedResponseSchema,
  filterPreferencesSchema,
  popularityLevelSchema,
  searchQuerySchema,
  searchResponseSchema,
} from '../validation/api';

export type ArticleDto = z.infer<typeof articleDtoSchema>;
export type PopularityLevel = z.infer<typeof popularityLevelSchema>;
export type FeedArticleDto = z.infer<typeof feedArticleDtoSchema>;
export type FilterPreferences = z.infer<typeof filterPreferencesSchema>;
export type FeedRequest = z.infer<typeof feedRequestSchema>;
export type FeedResponse = z.infer<typeof feedResponseSchema>;
export type FeedCursor = z.infer<typeof feedCursorSchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type SearchResponse = z.infer<typeof searchResponseSchema>;
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
