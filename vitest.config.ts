import { defineConfig } from 'vitest/config';

// Projects of docs/development.md.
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
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          // Needs DATABASE_URL: creates and migrates `<database>_test` on that server.
          globalSetup: ['tests/integration/support/global-setup.ts'],
          // The files share the test database and empty it before each test.
          fileParallelism: false,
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
