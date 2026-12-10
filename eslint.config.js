// @ts-check
// The @nuxt/eslint configuration composed with the rules of the typescript-strict skill, adapted to
// the three Nuxt source roots (app/, server/, shared/) and to tests/ (docs/development.md).
// Root configuration files are linted by the Nuxt configuration only, without type information.

import tseslint from 'typescript-eslint';
import withNuxt from './.nuxt/eslint.config.mjs';

const ROOTS = ['app', 'server', 'shared'];
const CODE = [...ROOTS.map((root) => `${root}/**/*.{ts,vue}`), 'tests/**/*.ts'];
const TYPES = [...ROOTS.map((root) => `${root}/types/**/*.ts`), 'tests/types/**/*.ts'];
const AMBIENT = ROOTS.map((root) => `${root}/types/**/*.d.ts`);
const VALIDATION = ROOTS.map((root) => `${root}/validation/**/*.ts`);

// Restricted in every file under CODE.
const ALWAYS = [
  {
    selector: 'TSEnumDeclaration',
    message: 'enum is banned: declare a union type in types/, plus an `as const` array in a logic module if the values are needed at runtime.',
  },
  {
    selector: ':matches(PropertyDefinition, AccessorProperty, VariableDeclarator)[definite=true]',
    message: 'Definite assignment (`x!: T`) is banned: initialize the value, or type it as optional and check it.',
  },
  {
    selector: 'TSModuleDeclaration[kind="module"]:not([body])',
    message: 'Shorthand `declare module` types the whole module as any: declare its exports in types/*.d.ts.',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(querySelector|querySelectorAll|closest)$/][typeArguments]',
    message: 'A type argument on a DOM query is an unchecked cast: narrow the result with instanceof.',
  },
  {
    selector: 'ImportSpecifier[importKind="type"], ExportSpecifier[exportKind="type"]',
    message: 'Use a top-level `import type` / `export type` statement, not an inline `type` modifier.',
  },
  {
    selector: 'CallExpression[callee.type="Identifier"][callee.name="require"]',
    message: 'ESM only: use import.',
  },
  {
    selector: 'MemberExpression[object.name="module"][property.name="exports"]',
    message: 'ESM only: use export.',
  },
  {
    selector: 'Identifier[name=/^__(dirname|filename)$/]',
    message: 'ESM only: use import.meta.dirname / import.meta.filename.',
  },
];

// Restricted outside the types/ folders.
const OUTSIDE_TYPES = [
  {
    selector: 'TSTypeAliasDeclaration, TSInterfaceDeclaration',
    message: 'Declare types and interfaces under app/types/, server/types/ or shared/types/ (tests/types/ for test-only types) and import them with `import type`.',
  },
  {
    selector: 'TSModuleDeclaration',
    message: 'Declare global and module augmentations under a types/ folder.',
  },
];

// Restricted outside the validation/ folders.
const OUTSIDE_VALIDATION = [
  {
    selector:
      'TSUnknownKeyword:not(TSTypeParameter TSUnknownKeyword, CatchClause > Identifier > TSTypeAnnotation > TSUnknownKeyword)',
    message: '`unknown` is only allowed in validation/ folders, catch clauses and generic constraints: narrow raw input in validation/.',
  },
  {
    selector: 'MemberExpression[object.type="MetaProperty"][property.name="env"]',
    message: 'Read import.meta.env in a validation/ folder and expose a typed config.',
  },
];

// Files under types/ hold type declarations only.
const TYPES_ONLY = {
  selector:
    'Program > :not(ImportDeclaration[importKind="type"], ExportNamedDeclaration[exportKind="type"], ExportAllDeclaration[exportKind="type"], ExportNamedDeclaration[specifiers.length=0]:not([declaration], [source]), TSTypeAliasDeclaration, TSInterfaceDeclaration, TSModuleDeclaration[kind="global"], TSModuleDeclaration[kind="module"][body])',
  message: 'Files under types/ hold type declarations only: no runtime code, no value import or export.',
};

// types/*.d.ts holds ambient declarations of untyped modules and asset imports only.
const AMBIENT_ONLY = {
  selector: 'Program > :not(TSModuleDeclaration[kind="module"][body])',
  message: 'types/*.d.ts holds only `declare module \'...\' { ... }` for untyped packages and asset imports; everything else goes in types/*.ts.',
};

const RAW_INPUT_MESSAGE = 'Read raw input in a validation/ folder and expose a typed value.';

const ESM_IMPORTS = [
  { name: 'node:module', importNames: ['createRequire'], message: 'ESM only: use import.' },
  { name: 'module', importNames: ['createRequire'], message: 'ESM only: use import.' },
];

const RAW_INPUT_IMPORTS = [
  { name: 'node:process', importNames: ['env', 'argv'], message: RAW_INPUT_MESSAGE },
  { name: 'process', importNames: ['env', 'argv'], message: RAW_INPUT_MESSAGE },
];

// Only server/api/ and server/middleware/ import h3 or Nitro (docs/architecture.md, "Repository layout").
const NITRO_MESSAGE = 'Only server/api/ and server/middleware/ import h3 or Nitro: the aggregator, the migration script and the seeder reuse the other modules outside Nitro.';
const NITRO_PACKAGES = ['h3', 'nitropack', 'nitropack/*'];

// The type-checked rules of typescript-eslint's recommendedTypeChecked preset; @nuxt/eslint already
// enables the untyped ones and sets the parsers, which must stay vue-eslint-parser for .vue files.
const typeCheckedRules = Object.assign({}, ...tseslint.configs.recommendedTypeCheckedOnly.map((config) => config.rules ?? {}));

export default withNuxt(
  {
    name: 'veyro/strict',
    files: CODE,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.vue'],
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      ...typeCheckedRules,
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-check': false, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
      ],
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-explicit-any': ['error', { fixToUnknown: false, ignoreRestArgs: false }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-restricted-imports': ['error', { paths: [...ESM_IMPORTS, ...RAW_INPUT_IMPORTS] }],
      'no-restricted-properties': [
        'error',
        { object: 'JSON', property: 'parse', message: RAW_INPUT_MESSAGE },
        { object: 'process', property: 'env', message: RAW_INPUT_MESSAGE },
        { object: 'process', property: 'argv', message: RAW_INPUT_MESSAGE },
        { object: 'window', property: 'localStorage', message: RAW_INPUT_MESSAGE },
        { object: 'window', property: 'sessionStorage', message: RAW_INPUT_MESSAGE },
        { object: 'location', property: 'search', message: RAW_INPUT_MESSAGE },
        { object: 'location', property: 'hash', message: RAW_INPUT_MESSAGE },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: RAW_INPUT_MESSAGE },
        { name: 'sessionStorage', message: RAW_INPUT_MESSAGE },
      ],
      'no-restricted-syntax': ['error', ...ALWAYS, ...OUTSIDE_TYPES, ...OUTSIDE_VALIDATION],
      'vue/no-v-html': 'error',
    },
  },
  {
    name: 'veyro/validation',
    files: VALIDATION,
    rules: {
      // The raw-input boundary: `as` (not the angle-bracket form), `unknown` and raw reads are allowed here.
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'allow' },
      ],
      'no-restricted-imports': ['error', { paths: ESM_IMPORTS }],
      'no-restricted-properties': 'off',
      'no-restricted-globals': 'off',
      'no-restricted-syntax': ['error', ...ALWAYS, ...OUTSIDE_TYPES],
    },
  },
  {
    name: 'veyro/types',
    files: TYPES,
    rules: {
      'no-restricted-syntax': ['error', ...ALWAYS, ...OUTSIDE_VALIDATION, TYPES_ONLY],
    },
  },
  {
    name: 'veyro/ambient',
    files: AMBIENT,
    rules: {
      'no-restricted-syntax': ['error', ...ALWAYS, AMBIENT_ONLY],
    },
  },
  {
    name: 'veyro/declaration-files',
    files: [...ROOTS.map((root) => `${root}/**/*.d.ts`), 'tests/**/*.d.ts'],
    ignores: AMBIENT,
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'Declaration files are only allowed under types/ folders, for ambient module declarations.' },
      ],
    },
  },
  {
    name: 'veyro/nitro-boundary/server',
    files: ['server/**/*.ts'],
    ignores: ['server/api/**', 'server/middleware/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [{ group: [...NITRO_PACKAGES, '#imports'], message: NITRO_MESSAGE }] },
      ],
    },
  },
  {
    name: 'veyro/nitro-boundary/client',
    files: ['app/**/*.{ts,vue}', 'shared/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [{ group: NITRO_PACKAGES, message: NITRO_MESSAGE }] },
      ],
    },
  },
);
