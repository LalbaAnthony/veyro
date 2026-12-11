import { openDB } from 'idb';
import type { VeyroDatabase, VeyroDbSchema } from '../types/storage';

// IndexedDB database of the user's data (P-01, docs/architecture.md, "Local storage"). A schema
// change raises the version and adds its step to `upgrade`, which runs every step above the version
// found in the browser.
export const DATABASE_NAME = 'veyro';
const DATABASE_VERSION = 1;

let connection: Promise<VeyroDatabase> | null = null;

// The connection of the document, shared by the feed, the favorites and the pages. A failed opening
// is not kept: the next call tries again.
export function veyroDatabase(): Promise<VeyroDatabase> {
  connection ??= openForgettingFailure();
  return connection;
}

async function openForgettingFailure(): Promise<VeyroDatabase> {
  try {
    return await openVeyroDatabase();
  } catch (error) {
    connection = null;
    throw error;
  }
}

export function openVeyroDatabase(): Promise<VeyroDatabase> {
  return openDB<VeyroDbSchema>(DATABASE_NAME, DATABASE_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('session');
        database.createObjectStore('queue', { keyPath: 'id' }).createIndex('rank', 'rank');
        database.createObjectStore('seen', { keyPath: 'id' }).createIndex('publishedAt', 'publishedAt');
        database.createObjectStore('history', { keyPath: 'id' }).createIndex('viewedAt', 'viewedAt');
        database.createObjectStore('favorites', { keyPath: 'id' }).createIndex('addedAt', 'addedAt');
      }
    },
  });
}
