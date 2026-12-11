import { openDB } from 'idb';
import type { VeyroDatabase, VeyroDbSchema } from '../types/storage';

// IndexedDB database of the user's data (P-01, docs/architecture.md, "Local storage"). A schema
// change raises the version and adds its step to `upgrade`, which runs every step above the version
// found in the browser.
export const DATABASE_NAME = 'veyro';
const DATABASE_VERSION = 1;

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
