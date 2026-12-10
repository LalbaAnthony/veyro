import { log } from '../log';
import { readServerEnv } from '../validation/env';
import { connectDatabase } from './client';
import { assertSeedingAllowed, seedDatabase } from './seeder';

// `npm run db:seed`: replaces every article with fake ones. Development only.
const env = readServerEnv();
assertSeedingAllowed(env.NODE_ENV);
const connection = connectDatabase(env.DATABASE_URL, { max: 1 });
try {
  const result = await seedDatabase(connection.db, { nodeEnv: env.NODE_ENV, now: new Date() });
  log('info', 'Database seeded', { deleted: result.deleted, inserted: result.inserted });
} finally {
  await connection.close();
}
