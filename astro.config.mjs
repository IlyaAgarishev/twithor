import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://twithor.com',
  devToolbar: {
    enabled: false,
  },
  markdown: {
    shikiConfig: {
      // Единая тема кода для постов и сниппетов в ленте (lib/feed.ts)
      theme: 'github-dark-default',
    },
  },
  integrations: [
    react(),
    mdx(),
    sitemap({
      // Закладки — приватная страница, не для поисковиков
      filter: (page) => !page.includes('/bookmarks'),
    }),
  ],
});
