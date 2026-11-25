import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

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
const snippetMedia = ({ image }) =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('none') }),
    z.object({
      type: z.literal('code'),
      lang: z.string().default('ts'),
      code: z.string(),
    }),
    z.object({
      type: z.literal('image'),
      image: image(),
      alt: z.string().default(''),
    }),
  ]);

const posts = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/posts' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      // Категория поста (например «Разработка») — показывается в шапке поста справа
      category: z.string(),
      tags: z.array(z.string()).default([]),
      // Закреп — пост поднимается наверх ленты, сразу после приветственной карточки
      pinned: z.boolean().default(false),
      // Карточка-закреп: бейдж «Закреплено», шапка с автором вместо заголовка,
      // всегда самый первый пост ленты
      welcome: z.boolean().default(false),
      cover: image().optional(),
      draft: z.boolean().default(false),
      // Сниппет для ленты на главной. Всё опционально:
      // title -> падает на title, text -> на description, media -> карточка без медиа.
      snippet: z
        .object({
          title: z.string().optional(),
          text: z.string().optional(),
          media: snippetMedia({ image }).optional(),
        })
        .optional(),
    }),
});

export const collections = { posts };
