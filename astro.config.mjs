import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://twithor.com',
  devToolbar: {
    enabled: false,
  },
  // Предзагрузка страниц: курсор навёл / ссылка во вьюпорте — HTML уже тянется.
  // Сайт статический, prefetch стоит ~1KB, а переходы становятся мгновенными.
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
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
