import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { keywordPatterns } from '../../../../server/feed/keywords';
import { buildMatchText, matchesKeyword } from '../../../../shared/text/keywords';
import { connectTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const resultSchema = z.array(z.object({ matches: z.boolean() })).length(1);

afterAll(() => connection.close());

// Title, excerpt, keyword, and whether the keyword hides the article.
const CASES: readonly (readonly [string, string | null, string, boolean])[] = [
  ['Java 21 is out', null, 'Java', true],
  ['JavaScript tips', null, 'Java', false],
  ['Java21', null, 'java', false],
  ['Élection présidentielle', null, 'election', true],
  ['Les élections de 2027', null, 'Élection', false],
  ['C++ and Rust', null, 'c++', true],
  ['C++26 is coming', null, 'C++', false],
  ['ASP.NET Core 10', null, '.NET', false],
  ['The .NET runtime', null, '.net', true],
  ['axb test', null, 'a.b', false],
  ['a.b test', null, 'a.b', true],
  ['Price: $100 [beta]', null, '$100 [beta]', true],
  ['a|b or c', null, 'a|b', true],
  ['b alone', null, 'a|b', false],
  ['Path c:\\temp\\x', null, 'c:\\temp', true],
  ['Rust (programming language)', null, '(programming', true],
  ['AI-powered tools', null, 'ai', true],
  ['user_name field', null, 'user', true],
  ['Open', 'source code', 'open source', false],
  ['Multiple   spaces here', null, '  multiple spaces ', true],
  ['søk engine', null, 's', false],
  ['日本語の記事', null, '日本', false],
  ['日本 news', null, '日本', true],
  ['x٣ release', null, 'x', false],
  ['Chapterⅻ', null, 'chapter', false],
  ['x² growth', null, 'x', true],
  ['½price', null, 'price', true],
  ['step① done', null, 'step', true],
  ['🚀 launch day', null, '🚀', true],
  ['Title', 'Excerpt mentions crypto here', 'Crypto', true],
];

describe('excluded keywords', () => {
  it.each(CASES)('gives the same result in SQL and in TypeScript: "%s" / "%s" / "%s" (PREF-05)', async (title, excerpt, keyword, hidden) => {
    const matchText = buildMatchText(title, excerpt);
    const rows = await db.execute(
      sql`select ${matchText} ~ any (array(select jsonb_array_elements_text(${JSON.stringify(keywordPatterns([keyword]))}::jsonb))) as matches`,
    );

    expect(matchesKeyword(matchText, keyword)).toBe(hidden);
    expect(resultSchema.parse(rows)).toEqual([{ matches: hidden }]);
  });
});
