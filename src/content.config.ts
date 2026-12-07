import { defineCollection, z } from 'astro:content';
import type { ImageFunction } from 'astro:content';
import { glob } from 'astro/loaders';
import { existsSync, readdirSync } from 'node:fs';

/**
 * Правило слагов: EN- и RU-версия одной статьи имеют ОДИН слаг (на английском).
 * Это даёт автоматические пары для hreflang, одинаковые og-имена и чистые URL.
 * RU-сборка сверяется с EN-набором: слаг без пары — громкий warning на билде.
 */
function checkRuSlugs() {
  if (!existsSync('./src/content/posts') || !existsSync('./src/content/posts-ru')) return;
  const en = new Set(
    readdirSync('./src/content/posts')
      .filter((f) => f.endsWith('.mdx'))
      .map((f) => f.replace(/\.mdx$/, '')),
  );
  const missing = readdirSync('./src/content/posts-ru')
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''))
    .filter((slug) => !en.has(slug));
  if (missing.length) {
    console.warn(
      `\n  ! Слаги без EN-пары (нужен такой же файл в src/content/posts/): ${missing.join(', ')}\n` +
        `  ! Правило: одна статья = один слаг на обоих языках (см. README «Два языка»)\n`,
    );
  }
}
checkRuSlugs();

/**
 * Медиа сниппета в ленте. `none` — карточка без медиа (только заголовок и текст).
 *
 * Картинка в сниппете:
 * - положи файл в `src/assets/` и укажи путь здесь — это отдельная картинка,
 *   она не обязана совпадать с cover или картинками внутри поста;
 * - рекомендованный размер 490×211 (широкий формат ~21:9, как карточка в твиттере) —
 *   такое соотношение смотрится в ленте лучше всего;
 * - в любом случае картинка ужмётся под лимиты ленты с сохранением пропорций:
 *   не шире карточки и не выше 260px.
 */
const snippetMedia = ({ image }: { image: ImageFunction }) =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('none') }),
    z.object({
      type: z.literal('code'),
      lang: z.string().default('ts'),
      code: z.string(),
    }),
    z.object({
      type: z.literal('image'),
      // пустая строка от формы Front Matter трактуем как «картинки нет»
      image: z.preprocess((v) => (v === '' ? undefined : v), image().optional()),
      alt: z.string().default(''),
    }),
  ]);

/**
 * Статьи: EN (src/content/posts) и RU (src/content/posts-ru) — ОДНА схема на обе
 * коллекции. Обе всегда загружаются (и в dev, и на билде), фильтр по языку —
 * в src/lib/content.ts. Загружать обе обязательно: иначе два параллельных
 * dev-сервера дерутся за общий контент-стор .astro/data-store.json.
 */
const postsSchema = ({ image }: { image: ImageFunction }) =>
  z.object({
    title: z.string(),
    // Лид — единственный описательный текст: статья под заголовком,
    // мета-теги, RSS и фолбэк текста ленты (HTML разрешён, на билде срезается)
    lead: z.string(),
    pubDate: z.coerce.date(),
    // Категория поста (например «Разработка») — показывается в трендах
    category: z.string(),
    // Закреп — пост поднимается наверх ленты, сразу после приветственной карточки
    pinned: z.boolean().default(false),
    // Тренд — пост попадает в блок «В тренде» (максимум 3 таких поста)
    trend: z.boolean().default(false),
    // Карточка-закреп: бейдж «Закреплено», шапка с автором вместо заголовка,
    // всегда самый первый пост ленты
    welcome: z.boolean().default(false),
    draft: z.boolean().default(false),
    // Свой заголовок для og-карточки поста (шаблон /og-post/ + генератор npm run og).
    // Не задан -> на карточке будет title поста
    og_img_title: z.string().optional(),
    // Сниппет для ленты на главной. Всё опционально:
    // title -> падает на title, text -> на description, media -> карточка без медиа.
    snippet: z
      .object({
        title: z.string().optional(),
        text: z.string().optional(),
        // пустые поля медиа от формы Front Matter (media.type: "") -> без медиа
        media: z.preprocess(
          (v) => (v && typeof v === 'object' && 'type' in v && v.type === '' ? undefined : v),
          snippetMedia({ image }).optional(),
        ),
      })
      .optional(),
  });

const postsEn = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/posts' }),
  schema: postsSchema,
});

const postsRu = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/posts-ru' }),
  schema: postsSchema,
});

/**
 * Статичные страницы (about, rules, privacy, accessibility) — MDX-коллекция.
 * Роуты (/about/ и т.д.) рендерят запись коллекции через TextPage.
 */
const pagesSchema = z.object({
  // Полный <title> в шапке браузера
  title: z.string(),
  // Крупный h1 на странице
  heading: z.string(),
  // Подпись рядом со стрелкой «назад»
  label: z.string(),
  // Подзаголовок под h1 (он же description в <head>, HTML разрешён)
  lead: z.string(),
  description: z.string().optional(),
});

const pagesEn = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages-en' }),
  schema: pagesSchema,
});

const pagesRu = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages-ru' }),
  schema: pagesSchema,
});

export const collections = { postsEn, postsRu, pagesEn, pagesRu };
