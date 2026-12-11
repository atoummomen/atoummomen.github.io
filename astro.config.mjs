// @ts-check
import { defineConfig } from 'astro/config';

// Static output is Astro's default; GitHub Pages `site`/`base` get set in the deploy step.
export default defineConfig({
  // The site's CSS is a few KB: inlining it removes render-blocking requests.
  build: { inlineStylesheets: 'always' },
});
