// @ts-check
import { defineConfig } from 'astro/config';

// Served from the user site repo (atoummomen.github.io), so no `base` is needed.
export default defineConfig({
  site: 'https://atoummomen.github.io',
  // The site's CSS is a few KB: inlining it removes render-blocking requests.
  build: { inlineStylesheets: 'always' },
});
