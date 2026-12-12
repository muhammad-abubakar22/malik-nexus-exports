import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Production domain should be updated here and in src/data/site.config.ts once finalized.
export default defineConfig({
  site: 'https://maliknexusexports.com',
  output: 'static',
  integrations: [sitemap()],
});
