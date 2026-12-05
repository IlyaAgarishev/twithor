import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Язык сборки: PUBLIC_LANG=ru → сборка для twithor.ru (русский интерфейс),
// иначе дефолт en → twithor.com. Один код, два билда.
const lang = process.env.PUBLIC_LANG === 'ru' ? 'ru' : 'en';

export default defineConfig({
  site: lang === 'ru' ? 'https://twithor.ru' : 'https://twithor.com',
  devToolbar: {
    enabled: false,
  },
  // Прошиваем язык статически: import.meta.env.PUBLIC_LANG одинаков на сервере и клиенте
  vite: {
    define: {
      'import.meta.env.PUBLIC_LANG': JSON.stringify(lang),
    },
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
