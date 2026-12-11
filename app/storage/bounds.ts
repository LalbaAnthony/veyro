// Bounds of the data kept in the browser (NFR-04). Favorites are unbounded.

// Articles of the reserve.
export const RESERVE_CAPACITY = 200;

// Entries of the history (HIST-03).
export const HISTORY_CAPACITY = 500;

// A seen article is forgotten 90 days after its publication, when the server has deleted it (AGG-03).
export const SEEN_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
