import { createHash } from 'node:crypto';

// CSP hash sources of the inline scripts of the Nuxt shell (the runtime configuration in
// window.__NUXT__, the import map of the entry): script-src 'self' alone would block them. The shell
// carries no request data, so every inline script it holds is allowed by its SHA-256 hash, and no
// other inline script. nuxt.config.ts imports this module for the prerendered shell: it must import
// nothing relative, because the Node tsconfig of the configuration files only resolves relative
// imports written with their extension.

const SCRIPT_ELEMENT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
// A src attribute, not data-src.
const SRC_ATTRIBUTE = /(?:^|\s)src\s*=/i;
const TYPE_ATTRIBUTE = /(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;
// Types of the script elements that the browser runs, and that CSP therefore checks. Any other type,
// such as the application/json payload of Nuxt, is a data block that never runs.
const EXECUTABLE_TYPES = new Set([
  '',
  'module',
  'importmap',
  'speculationrules',
  'text/javascript',
  'application/javascript',
  'text/ecmascript',
  'application/ecmascript',
]);

function isExecutable(attributes: string): boolean {
  const match = TYPE_ATTRIBUTE.exec(attributes);
  if (match === null) {
    return true;
  }
  const type = match[1] ?? match[2] ?? match[3] ?? '';
  return EXECUTABLE_TYPES.has(type.trim().toLowerCase());
}

// The hash sources of the inline scripts of an HTML document, in document order, without duplicates.
export function inlineScriptHashes(html: string): string[] {
  const hashes = new Set<string>();
  for (const match of html.matchAll(SCRIPT_ELEMENT)) {
    const attributes = match[1] ?? '';
    if (SRC_ATTRIBUTE.test(attributes) || !isExecutable(attributes)) {
      continue;
    }
    // The HTML parser turns CRLF and CR into LF before the browser hashes the content.
    const content = (match[2] ?? '').replace(/\r\n?/g, '\n');
    hashes.add(`'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`);
  }
  return [...hashes];
}
