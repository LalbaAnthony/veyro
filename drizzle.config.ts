import { defineConfig } from 'drizzle-kit';

// `npm run db:generate` writes an SQL migration from the schema; it needs no database connection.
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
});
