import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineNuxtConfig } from 'nuxt/config';
import { addRendererPlugin, defineNuxtModule } from 'nuxt/kit';
import { ROUTE_RULES } from './server/http/headers.ts';

// Compiler options of the typescript-strict skill (docs/development.md, "TypeScript conventions").
// Nuxt and Nitro merge user tsconfig options into their defaults with defu, which concatenates
// arrays such as `lib` and `types`: the options are therefore applied by the hooks that generate
// the tsconfigs, which replace the values instead of merging them.
const STRICT_OPTIONS = {
  strict: true,
  target: 'es2024',
  verbatimModuleSyntax: true,
  isolatedModules: true,
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  noImplicitOverride: true,
  noImplicitReturns: true,
  noFallthroughCasesInSwitch: true,
  noPropertyAccessFromIndexSignature: true,
  forceConsistentCasingInFileNames: true,
  skipLibCheck: true,
};

// Client (app/) and shared/: the skill's "Vite app" column.
const BROWSER_OPTIONS = {
  ...STRICT_OPTIONS,
  lib: ['es2024', 'dom', 'dom.iterable'],
  module: 'esnext',
  moduleResolution: 'bundler',
  types: ['vite/client'],
};

// Server: Node APIs, bundled by Nitro and esbuild, hence the bundler resolution.
const SERVER_OPTIONS = {
  ...STRICT_OPTIONS,
  lib: ['es2024'],
  module: 'esnext',
  moduleResolution: 'bundler',
  types: ['node'],
};

// Configuration files run by Node: the skill's "Node" column. The Playwright tests share this
// program, and the callbacks they hand to page.evaluate() and addInitScript() run in the browser:
// hence the DOM libraries.
const NODE_OPTIONS = {
  ...STRICT_OPTIONS,
  lib: ['es2024', 'dom', 'dom.iterable'],
  module: 'nodenext',
  moduleResolution: 'nodenext',
  types: ['node'],
};

// Paths are relative to the build directory (.nuxt/), where the tsconfigs are written.
// tests/types/ holds the test-only types, such as the Vitest augmentation of the integration tests;
// tests/types/app/ those that depend on the client, checked with it.
const APP_TESTS = ['../tests/app/**/*', '../tests/types/app/**/*'];
const SERVER_TESTS = ['../tests/unit/**/*', '../tests/integration/**/*', '../tests/types/*'];
// Configuration files and the Playwright tests, run by Node.
const CONFIG_FILES = ['../vitest.config.ts', '../drizzle.config.ts', '../playwright.config.ts', '../tests/e2e/**/*'];

export default defineNuxtConfig({
  compatibilityDate: '2026-12-10',
  ssr: false,
  srcDir: 'app/',
  modules: [
    '@nuxt/eslint',
    '@nuxtjs/i18n',
    // Allows the inline scripts of the shell by hash in its Content-Security-Policy.
    defineNuxtModule({
      meta: { name: 'veyro:shell-csp' },
      setup() {
        addRendererPlugin(fileURLToPath(new URL('server/renderer/csp.ts', import.meta.url)));
      },
    }),
  ],
  // Security and cache headers of every response (docs/architecture.md, "Security").
  routeRules: ROUTE_RULES,
  imports: {
    autoImport: false,
  },
  components: {
    dirs: [],
  },
  app: {
    head: {
      title: 'Veyro',
      // viewport-fit=cover exposes the safe areas of the screen to env(safe-area-inset-*).
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
    },
  },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  // Interface in French and English (I18N-01). The language is set on launch by app/plugins/locale.ts
  // (PREF-08); the messages of i18n/locales/ are bundled by i18n/i18n.config.ts.
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'en',
    locales: [
      { code: 'fr', language: 'fr' },
      { code: 'en', language: 'en' },
    ],
    detectBrowserLanguage: false,
  },
  nitro: {
    preset: 'node-server',
    imports: false,
    hooks: {
      'types:extend'(types) {
        const tsConfig = (types.tsConfig ??= {});
        tsConfig.compilerOptions = { ...tsConfig.compilerOptions, ...SERVER_OPTIONS };
        tsConfig.include = [...(tsConfig.include ?? []), ...SERVER_TESTS];
      },
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
  hooks: {
    'prepare:types'({ tsConfig, sharedTsConfig, nodeTsConfig }) {
      tsConfig.compilerOptions = { ...tsConfig.compilerOptions, ...BROWSER_OPTIONS };
      tsConfig.include = [...(tsConfig.include ?? []), ...APP_TESTS];
      sharedTsConfig.compilerOptions = { ...sharedTsConfig.compilerOptions, ...BROWSER_OPTIONS };
      nodeTsConfig.compilerOptions = { ...nodeTsConfig.compilerOptions, ...NODE_OPTIONS };
      nodeTsConfig.include = [...(nodeTsConfig.include ?? []), ...CONFIG_FILES];
    },
  },
});
