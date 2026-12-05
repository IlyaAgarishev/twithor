// Форматирование чисел для счётчиков (используется и на сервере, и в браузере).
// Формы слов зависят от языка сборки (src/lib/i18n.ts).

import { lang } from './i18n';

const oneDecimal = (value: number) =>
  (Math.round(value * 10) / 10).toLocaleString(
    lang === 'ru' ? 'ru-RU' : 'en-US',
    { maximumFractionDigits: 1 },
  );

/** 606 → «606», 1234 → «1.2K», 12345 → «12K», 1 234 567 → «1.2M». */
export function formatFollowers(count: number): string {
  if (count < 1_000) return String(count);
  if (count < 10_000) return `${oneDecimal(count / 1_000)}K`;
  if (count < 1_000_000) {
    const thousands = Math.round(count / 1_000);
    if (thousands < 1_000) return `${thousands}K`;
  }
  return `${oneDecimal(count / 1_000_000)}M`;
}

/** Русская тройка форм: 1 пост, 2 поста, 5 постов. */
const ruPlural = (count: number, forms: [string, string, string]): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
};

/** Правильная форма слова: 1 follower, 2 followers / 1 подписчик, 2 подписчика. */
export function followersWord(count: number): string {
  if (lang === 'ru') return ruPlural(count, ['подписчик', 'подписчика', 'подписчиков']);
  return count === 1 ? 'follower' : 'followers';
}

/** Правильная форма слова: 1 post, 2 posts / 1 статья, 2 статьи. */
export function postsWord(count: number): string {
  if (lang === 'ru') return ruPlural(count, ['статья', 'статьи', 'статей']);
  return count === 1 ? 'post' : 'posts';
}
