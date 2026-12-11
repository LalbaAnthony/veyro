import { findSource } from '../../shared/catalog/sources';
import type { ArticleDto } from '../../shared/types/api';
import type { ArticleSnapshot } from '../types/storage';

// The local copy of an article kept by the history and the favorites (HIST-06, FAV-01): it carries
// the name of its source, so that it stays readable after the source leaves the catalog (SRC-06). A
// source unknown to this version of the catalog is named by its identifier.
export function toSnapshot(article: ArticleDto): ArticleSnapshot {
  return { ...article, sourceName: findSource(article.sourceId)?.name ?? article.sourceId };
}
