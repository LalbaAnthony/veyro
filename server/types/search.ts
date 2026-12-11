import type { Language, SourceId } from '../../shared/types/catalog';

// What a search request selects (docs/architecture.md, "Search").
export interface SearchFilter {
  // The query typed by the user, in the syntax of SEARCH-02.
  readonly query: string;
  // Catalog sources left by the source and theme filters (SEARCH-04, SRC-06): never empty.
  readonly sourceIds: readonly SourceId[];
  // Language filter on the article (SEARCH-04); null for every language.
  readonly language: Language | null;
}
