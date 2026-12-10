import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
// Dev-only админ-API: правка текста статей инплейс со страницы поста.
// apply: 'serve' — в prod-сборку не попадает, на проде роутов не существует.
import { adminApi } from './scripts/admin-api.mjs';
// Гард от EPERM-гонки двух параллельных dev-серверов за общий .astro-стор
import { patchContentStoreGuard } from './scripts/content-store-guard.mjs';

patchContentStoreGuard();

// Язык сборки: PUBLIC_LANG=ru → сборка для twithor.ru (русский интерфейс),
// иначе дефолт en → twithor.com. Один код, два билда.
const lang = process.env.PUBLIC_LANG === 'ru' ? 'ru' : 'en';

// Фирменная тема подсветки кода: одна на статьи (shikiConfig) и сниппеты (feed.ts)
import { codeTheme } from './src/lib/code-theme';
// Шифр акцента ==текст== -> <b class="duo"> (см. docs/DESIGN.md, раздел «Акценты»)
import remarkDuo from './src/lib/remark-duo';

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
    plugins: [adminApi()],
  },
  // Предзагрузка страниц: курсор навёл / ссылка во вьюпорте — HTML уже тянется.
  // Сайт статический, prefetch стоит ~1KB, а переходы становятся мгновенными.
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  markdown: {
    remarkPlugins: [remarkDuo],
    shikiConfig: {
      // Фирменная тема подсветки (src/lib/code-theme.ts) — палитра бренда,
      // не сторонний github-dark-default
      theme: codeTheme,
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
