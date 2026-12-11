import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { generateFavicon, generateTransparentAsset } from '@vite-pwa/assets-generator/api';
import { minimal2023Preset } from '@vite-pwa/assets-generator/config';
import { defineNuxtConfig } from 'nuxt/config';
import { addRendererPlugin, defineNuxtModule } from 'nuxt/kit';
import { contentSecurityPolicy, ROUTE_RULES } from './server/http/headers.ts';
import { inlineScriptHashes } from './server/http/script-hashes.ts';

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

// The near-black of the logo (DESIGN.md, "Colors"): the frame of the installed app, its splash
// screen, and the ground of the icons that need one.
const NEAR_BLACK = '#0B0A10';

// The source of every icon. Absolute, so that it does not depend on the directory it is resolved from.
const LOGO_PATH = fileURLToPath(new URL('app/assets/logo.svg', import.meta.url));

// Icons of the installed app, generated at build time from the logo, a near-black square: edge to edge
// where the platform shows the image as is; on near-black with room around the waves where it cuts a
// shape out of it (maskable: the safe zone is the centered circle of 80 %) or rounds it (iOS). The
// favicon is generated apart (roundedFavicon).
const ICON_PRESET = {
  ...minimal2023Preset,
  transparent: { ...minimal2023Preset.transparent, padding: 0, favicons: [] },
  maskable: { ...minimal2023Preset.maskable, padding: 0.3, resizeOptions: { background: NEAR_BLACK } },
  apple: { ...minimal2023Preset.apple, padding: 0.2, resizeOptions: { background: NEAR_BLACK } },
};

const FAVICON_SIZE = 48;

// The favicon: the logo with its corners rounded by an eighth of its side (DESIGN.md, "Brand mark"),
// which the PWA module cannot do. The logo is embedded as is, so that any new version of it works.
async function roundedFavicon(): Promise<Buffer> {
  const logo = await readFile(LOGO_PATH, 'base64');
  const rounded = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <clipPath id="corners"><rect width="512" height="512" rx="64"/></clipPath>
    <image width="512" height="512" clip-path="url(#corners)" href="data:image/svg+xml;base64,${logo}"/>
  </svg>`;
  const image = await generateTransparentAsset('png', Buffer.from(rounded), FAVICON_SIZE, { padding: 0, outputOptions: {} });
  return generateFavicon('png', await image.toBuffer());
}

export default defineNuxtConfig({
  compatibilityDate: '2026-12-10',
  ssr: false,
  srcDir: 'app/',
  // Nuxt DevTools are not installed: left enabled, Nuxt adds a widget offering to install them, which
  // makes every page of the dev server taller than the window.
  devtools: { enabled: false },
  modules: [
    '@nuxt/eslint',
    '@nuxtjs/i18n',
    '@vite-pwa/nuxt',
    // Allows the inline scripts of the shell by hash in its Content-Security-Policy.
    defineNuxtModule({
      meta: { name: 'veyro:shell-csp' },
      setup() {
        addRendererPlugin(fileURLToPath(new URL('server/renderer/csp.ts', import.meta.url)));
      },
    }),
    // Serves the favicon as a public file, precached with the others.
    defineNuxtModule({
      meta: { name: 'veyro:favicon' },
      setup(_options, nuxt) {
        const directory = join(nuxt.options.buildDir, 'favicon');
        (nuxt.options.nitro.publicAssets ??= []).push({ dir: directory, maxAge: 0 });
        // Not during the setup, after which Nuxt empties its build directory.
        nuxt.hook('build:before', async () => {
          await mkdir(directory, { recursive: true });
          await writeFile(join(directory, 'favicon.ico'), await roundedFavicon());
        });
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
      meta: [
        // viewport-fit=cover exposes the safe areas of the screen to env(safe-area-inset-*).
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: NEAR_BLACK },
        // iOS: the installed app runs full screen, under a translucent status bar over the near-black
        // of the top safe area.
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'Veyro' },
      ],
      // In the shell itself: the Apple touch icon is generated by the PWA module (ICON_PRESET), the
      // favicon by veyro:favicon.
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/favicon.ico', sizes: `${FAVICON_SIZE}x${FAVICON_SIZE}` },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
      ],
    },
  },
  // Installable app (PWA-01) and offline shell (docs/architecture.md, "Service worker"). The shell is
  // prerendered and precached with the assets, the bundled messages, the fonts and the icons; any
  // navigation falls back to it, except the API, which the service worker never caches: offline data
  // comes from IndexedDB.
  pwa: {
    strategies: 'generateSW',
    // PWA-03: a new version waits until every window of the app is closed (no skipWaiting), and no
    // prompt is ever shown.
    registerType: 'prompt',
    manifest: {
      id: '/',
      name: 'Veyro',
      short_name: 'Veyro',
      description: 'Tech news in a vertical feed, one article at a time, no account.',
      lang: 'en',
      dir: 'ltr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      theme_color: NEAR_BLACK,
      background_color: NEAR_BLACK,
    },
    pwaAssets: {
      image: LOGO_PATH,
      preset: ICON_PRESET,
      overrideManifestIcons: true,
    },
    generateSW: {
      globPatterns: ['**/*.{js,css,html,json,woff2,svg,png,ico}'],
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//],
      cleanupOutdatedCaches: true,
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
    // The shell that the service worker precaches and serves offline.
    prerender: { routes: ['/'] },
    hooks: {
      'types:extend'(types) {
        const tsConfig = (types.tsConfig ??= {});
        tsConfig.compilerOptions = { ...tsConfig.compilerOptions, ...SERVER_OPTIONS };
        tsConfig.include = [...(tsConfig.include ?? []), ...SERVER_TESTS];
      },
      // The prerendered shell is a static file, which the renderer plugin of the shells rendered on
      // request never sees: the hashes of its inline scripts go to the route rules of its paths,
      // which Nuxt compiles into the server after prerendering.
      'prerender:generate'(route, nitro) {
        if (route.error !== undefined || route.fileName?.endsWith('.html') !== true || route.contents === undefined) {
          return;
        }
        const policy = contentSecurityPolicy(inlineScriptHashes(route.contents));
        for (const path of new Set([route.route, route.fileName])) {
          const rules = nitro.options.routeRules[path] ?? {};
          nitro.options.routeRules[path] = { ...rules, headers: { ...rules.headers, 'content-security-policy': policy } };
        }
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
