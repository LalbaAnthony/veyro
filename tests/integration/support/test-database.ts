// The integration tests run against `<database>_test` on the server of DATABASE_URL, so that they
// never empty the development database.
const TEST_SUFFIX = '_test';

export function toTestDatabase(databaseUrl: string): { readonly url: string; readonly name: string } {
  const url = new URL(databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1));
  if (name === '') {
    throw new Error('DATABASE_URL names no database.');
  }
  const testName = name.endsWith(TEST_SUFFIX) ? name : `${name}${TEST_SUFFIX}`;
  url.pathname = `/${encodeURIComponent(testName)}`;
  return { url: url.href, name: testName };
}

export function isTestDatabaseUrl(databaseUrl: string): boolean {
  return decodeURIComponent(new URL(databaseUrl).pathname.slice(1)).endsWith(TEST_SUFFIX);
}
