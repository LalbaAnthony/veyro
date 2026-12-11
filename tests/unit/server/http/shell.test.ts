import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from '../../../../server/http/headers';
import { inlineScriptHashes } from '../../../../server/http/script-hashes';
import { shellContentSecurityPolicy } from '../../../../server/http/shell';

// The shell as Nuxt renders it, with a fixed build identifier.
const IMPORT_MAP = '{"imports":{"#entry":"/_nuxt/entry.js"}}';
const CONFIG = 'window.__NUXT__={};window.__NUXT__.config={public:{},app:{baseURL:"/",buildId:"test",buildAssetsDir:"/_nuxt/",cdnURL:""}}';
const SHELL = [
  '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Veyro</title>',
  `<script type="importmap">${IMPORT_MAP}</script>`,
  '<link rel="modulepreload" as="script" crossorigin href="/_nuxt/entry.js">',
  '<script type="module" src="/_nuxt/entry.js" crossorigin></script></head>',
  '<body><div id="__nuxt"></div><div id="teleports"></div>',
  `<script>${CONFIG}</script>`,
  '<script type="application/json" data-nuxt-data="nuxt-app" data-ssr="false" id="__NUXT_DATA__">[{"serverRendered":1},false]</script>',
  '</body></html>',
].join('');

// SHA-256 digests computed with openssl (`printf '%s' "$script" | openssl dgst -sha256 -binary | openssl base64`).
const IMPORT_MAP_HASH = "'sha256-YwFLm10551Y8yg/xFi7mxyOQBFPn8NO8Zfzs2vMQ52g='";
const CONFIG_HASH = "'sha256-AwcVno3iUWmAqxt6sjCsEtZJE8Kvk5HVLPNMSH6hzgs='";
const ALERT_HASH = "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='";
const LINES_HASH = "'sha256-fhj3NzEbLcOy8mndeDlrA1HxT7Zu+oefdoyyMYGIPHg='";

describe('inlineScriptHashes (NFR-03)', () => {
  it('hashes the import map and the runtime configuration of the Nuxt shell, in document order', () => {
    expect(inlineScriptHashes(SHELL)).toEqual([IMPORT_MAP_HASH, CONFIG_HASH]);
  });

  it('skips the scripts loaded from a URL and the data blocks', () => {
    const html = [
      '<script src="/_nuxt/entry.js"></script>',
      '<script type="module" src="/_nuxt/entry.js">alert(1)</script>',
      '<script type="application/json">alert(1)</script>',
      "<script type='text/plain'>alert(1)</script>",
      '<script type=application/ld+json>alert(1)</script>',
    ].join('');

    expect(inlineScriptHashes(html)).toEqual([]);
  });

  it('hashes every type of inline script that the browser runs', () => {
    for (const element of [
      '<script>alert(1)</script>',
      '<script type="module">alert(1)</script>',
      "<script type='TEXT/JAVASCRIPT'>alert(1)</script>",
      '<script type=text/javascript data-src="/x.js">alert(1)</script>',
      '<SCRIPT type="">alert(1)</SCRIPT >',
    ]) {
      expect(inlineScriptHashes(element), element).toEqual([ALERT_HASH]);
    }
  });

  it('hashes the content as the browser does, line endings normalized to LF', () => {
    expect(inlineScriptHashes('<script>a\r\nb</script><script>a\rb</script><script>a\nb</script>')).toEqual([LINES_HASH]);
  });
});

describe('shellContentSecurityPolicy (NFR-03)', () => {
  it('allows the inline scripts of the shell by hash, and nothing else', () => {
    expect(shellContentSecurityPolicy(SHELL)).toBe(contentSecurityPolicy([IMPORT_MAP_HASH, CONFIG_HASH]));
  });
});
