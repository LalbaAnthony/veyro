import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readSession, writeSession } from '../../../app/storage/session';
import type { SessionRecord, VeyroDatabase } from '../../../app/types/storage';
import { deleteTestDatabase, openRawDatabase, openTestDatabase } from './support';

const SESSION: SessionRecord = {
  seed: 'q3Xk2v8mHn1pW0aZbC4dEf',
  asOf: '2026-12-11T10:00:00.000Z',
  cursor: 'eyJ2IjoxfQ',
  exhausted: false,
};

describe('feed session (FEED-01, FEED-03)', () => {
  let database: VeyroDatabase;

  beforeEach(async () => {
    database = await openTestDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestDatabase(database);
  });

  it('keeps a single session, replaced by the next one (FEED-03)', async () => {
    expect(await readSession(database)).toBeNull();

    await writeSession(database, SESSION);
    await writeSession(database, { ...SESSION, cursor: null, exhausted: true });

    expect(await readSession(database)).toEqual({ ...SESSION, cursor: null, exhausted: true });
  });

  it('discards a corrupted session with a warning (FEED-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const raw = await openRawDatabase();
    await raw.put('session', { ...SESSION, seed: 'short' }, 'current');
    raw.close();

    expect(await readSession(database)).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });
});
