import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (docs/development.md, "Playwright"): the production build, started here, against
// the database of DATABASE_URL, migrated and seeded beforehand. Port 3100 leaves 3000 to the
// development stack.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: true,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } },
    {
      name: 'ios',
      use: {
        ...devices['iPhone 15'],
        // Safari on iOS shows the installation banner on the Feed until it is closed (PWA-04): closed
        // here, so that it does not take room from the covers; tests/e2e/settings.spec.ts opens it.
        storageState: {
          cookies: [],
          origins: [{ origin: BASE_URL, localStorage: [{ name: 'veyro:ios-install-hint-dismissed', value: 'true' }] }],
        },
      },
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node .output/server/index.mjs',
    url: BASE_URL,
    // Added to the environment of the run, which gives DATABASE_URL and PUBLIC_URL.
    env: { PORT: String(PORT), NODE_ENV: 'production' },
    reuseExistingServer: false,
  },
});
