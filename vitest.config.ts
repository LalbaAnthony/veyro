import { defineConfig } from 'vitest/config';

// Projects of docs/development.md: `integration` (real PostgreSQL) comes with the database.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'app',
          include: ['tests/app/**/*.test.ts'],
          environment: 'happy-dom',
        },
      },
    ],
  },
});
