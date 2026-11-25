import { codeToHtml } from 'shiki';

const MONTHS_GENITIVE = [
  'Января',
  'Февраля',
  'Марта',
  'Апреля',
  'Мая',
  'Июня',
  'Июля',
  'Августа',
  'Сентября',
  'Октября',
  'Ноября',
  'Декабря',
];

/** Дата в формате «18 Сентября, 2026». pubDate без времени, поэтому берём UTC-части —
 *  чтобы дата не уехала на день назад на билд-машине в другом часовом поясе. */
export function formatDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS_GENITIVE[date.getUTCMonth()]}, ${date.getUTCFullYear()}`;
}

/** Время чтения: ~200 слов в минуту, минимум 1. */
export function readingMinutes(body: string | undefined): number {
  const words = body ? body.split(/\s+/).length : 0;
  return Math.max(1, Math.round(words / 200));
}

/**
 * Относительное время для ленты: «N мин» / «N ч» / «N дн».
 * Считается на билде — как и раньше в захардкоженной ленте.
 */
export function relativeTime(date: Date, now = new Date()): string {
  const minutes = Math.max(1, Math.round((now.getTime() - date.getTime()) / 60000));
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ч`;
  return `${Math.round(hours / 24)} дн`;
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
