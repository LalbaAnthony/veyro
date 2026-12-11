import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

// Fragments shared by the raw SQL queries of the feed and the search.

// A list of strings as one parameter: a JSON array expanded by PostgreSQL. An empty list is valid.
export function textList(values: readonly string[]): SQL {
  return sql`(select jsonb_array_elements_text(${JSON.stringify(values)}::jsonb))`;
}

// A timestamptz as ISO 8601 in UTC, to the millisecond (the precision of the API) or to the
// microsecond (the precision of the column).
export function isoTimestamp(column: SQL, precision: 'MS' | 'US'): SQL {
  return sql`to_char(${column} at time zone 'UTC', ${`YYYY-MM-DD"T"HH24:MI:SS.${precision}"Z"`})`;
}
