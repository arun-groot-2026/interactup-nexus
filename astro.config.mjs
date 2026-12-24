import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://arun-groot-2026.github.io',
  base: '/interactup-nexus',
  trailingSlash: 'always',
  integrations: [react()],
});
