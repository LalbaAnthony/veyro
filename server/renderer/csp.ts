import type { RendererPlugin } from 'nuxt/server';
import { shellContentSecurityPolicy } from '../http/shell';

// Renderer plugin, registered by nuxt.config.ts: the Content-Security-Policy of the shell allows its
// inline scripts by hash, in place of the policy of the route rules. The shell of an SPA is never
// streamed, so render:document sees every document.
const plugin: RendererPlugin = ({ hooks }) => {
  hooks.hook('render:document', (context, { event }) => {
    event.res.headers.set('content-security-policy', shellContentSecurityPolicy(context.html));
  });
};

export default plugin;
