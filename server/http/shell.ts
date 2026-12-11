import { contentSecurityPolicy } from './headers';
import { inlineScriptHashes } from './script-hashes';

// The Content-Security-Policy of a shell, rendered on request (server/renderer/csp.ts) or
// prerendered (nuxt.config.ts): the policy of the route rules plus the hashes of its inline scripts.
export function shellContentSecurityPolicy(html: string): string {
  return contentSecurityPolicy(inlineScriptHashes(html));
}
