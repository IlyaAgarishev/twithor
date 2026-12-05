import { codeToHtml } from 'shiki';
import type { CollectionEntry } from 'astro:content';

import { lang } from './i18n';

type Post = CollectionEntry<'posts'>;

/**
 * Лид может содержать HTML (ссылка на автора в закрепе).
 * Для мета-тегов, RSS и ленты теги срезаем — там нужен голый текст.
 */
export function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/**
 * Публикуемость поста: draft скрывает пост только с прод-сборки.
 * На dev-сервере (локальное превью) черновики видны — иначе их не написать.
 */
export const isPublished = ({ data }: Pick<Post, 'data'>) =>
  !data.draft || import.meta.env.DEV;

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Форма родительного падежа: «23 ноября 2026»
const MONTHS_RU = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/** Дата: «September 18, 2026» (en) / «18 сентября 2026» (ru). pubDate без времени,
 *  поэтому берём UTC-части — чтобы дата не уехала на день назад на билд-машине
 *  в другом часовом поясе. */
export function formatDate(date: Date): string {
  if (lang === 'ru') {
    return `${date.getUTCDate()} ${MONTHS_RU[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
  return `${MONTHS_EN[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/**
 * Время чтения статьи. Считается на билде, в браузере не работает.
 * Прозу считаем по ~170 слов/мин (норма для русского текста),
 * код-блоки — отдельно построчно: ~3 сек на строку.
 * Import/export-строки MDX из словесного подсчёта исключены — их никто не читает.
 */
export function readingMinutes(body: string | undefined): number {
  if (!body) return 1;

  const codeFences = body.match(/```[\s\S]*?```/g) ?? [];
  const codeLines = codeFences.join('\n').split('\n').length;

  const prose = body
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^(import|export) .*$/gm, '');

  const words = prose.split(/\s+/).filter(Boolean).length;
  const seconds = (words / 170) * 60 + codeLines * 3;

  return Math.max(1, Math.ceil(seconds / 60));
}

/**
 * Относительное время для ленты: «N мин» / «N ч» / «N дн».
 * Считается на билде — как и раньше в захардкоженной ленте.
 */
export function relativeTime(date: Date, now = new Date()): string {
  const minutes = Math.max(1, Math.round((now.getTime() - date.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

/**
 * Тренды для блока «В тренде»: посты с trend:true, максимум 3 (может быть 1–2).
 * Пока постов с трендом нет — берём последние 3 статьи.
 */
export function pickTrends(posts: Post[], limit = 3): Post[] {
  const sorted = [...posts].sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  const marked = sorted.filter((post) => post.data.trend);
  if (marked.length) return marked.slice(0, limit);
  return sorted.slice(0, limit);
}

/**
 * Текст сниппета -> HTML: `` `код` `` превращается в <code>, остальное экранируется.
 * Контент пишешь только ты, поэтому такого мини-размечтания достаточно.
 */
export function snippetTextHtml(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
}

/**
 * Подсветка сниппета Shiki в палитре сайта (github-dark-default = цвета tk-* из global.css).
 * Фон подменяем на прозрачный — дно карточки красит .code-card.
 * Если язык незнакомый — отдаём просто <pre><code> без подсветки, билд не падает.
 */
export async function highlightSnippet(code: string, lang: string): Promise<string> {
  try {
    return await codeToHtml(code.trim(), {
      lang,
      theme: 'github-dark-default',
      colorReplacements: { '#0d1117': 'transparent' },
    });
  } catch {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<pre><code>${escaped}</code></pre>`;
  }
}
