// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const base = process.env.STARPORTS_BASE_PATH || '/';

export default defineConfig({
  site: 'https://starports.ai',
  base,
  trailingSlash: 'never',
  integrations: base === '/' ? [sitemap()] : [],
  build: {
    format: 'file',
    inlineStylesheets: 'always',
  },
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
});
