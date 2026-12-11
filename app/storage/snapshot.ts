import { findSource } from '../../shared/catalog/sources';
import type { ArticleDto } from '../../shared/types/api';
import type { ArticleSnapshot } from '../types/storage';

// The local copy of an article kept by the history and the favorites (HIST-06, FAV-01): it carries
// the name of its source, so that it stays readable after the source leaves the catalog (SRC-06). A
// source unknown to this version of the catalog keeps the name of the copy it comes from, if any, or
// is named by its identifier. Only the fields of the article are copied: a history entry made a
// favorite does not bring its viewing time.
export function toSnapshot(article: ArticleDto | ArticleSnapshot): ArticleSnapshot {
  const knownName = 'sourceName' in article ? article.sourceName : article.sourceId;
  return {
    id: article.id,
    url: article.url,
    discussionUrl: article.discussionUrl,
    sourceId: article.sourceId,
    sourceName: findSource(article.sourceId)?.name ?? knownName,
    title: article.title,
    excerpt: article.excerpt,
    publishedAt: article.publishedAt,
  };
}
