import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://twithor.com',
  devToolbar: {
    enabled: false,
  },
  markdown: {
    shikiConfig: {
      // Тема кода совпадает с палитрой сайта (lib/feed.ts)
      theme: 'github-dark-default',
    },
  },
  integrations: [
    mdx(),
    sitemap({
      // Закладки — приватная страница, не индексируем её в sitemap
      filter: (page) => !page.includes('/bookmarks'),
    }),
  ],
});
