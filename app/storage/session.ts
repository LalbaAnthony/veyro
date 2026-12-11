import type { SessionRecord, VeyroDatabase } from '../types/storage';
import { parseStoredRecord, sessionRecordSchema } from '../validation/storage';

// The feed session (FEED-01, FEED-03): seed, reference time, cursor of the next page, end reached.
const SESSION_KEY = 'current';

// Null when no session was stored, or when the stored one is invalid.
export async function readSession(database: VeyroDatabase): Promise<SessionRecord | null> {
  const raw = await database.get('session', SESSION_KEY);
  return raw === undefined ? null : parseStoredRecord(sessionRecordSchema, raw, 'session');
}

export async function writeSession(database: VeyroDatabase, session: SessionRecord): Promise<void> {
  await database.put('session', session, SESSION_KEY);
}
