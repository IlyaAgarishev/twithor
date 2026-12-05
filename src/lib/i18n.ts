/**
 * Язык сборки. Значение прошивается на билде через astro.config.mjs
 * (vite.define из PUBLIC_LANG): один репозиторий собирается дважды —
 * twithor.com (en, дефолт) и twithor.ru (ru, PUBLIC_LANG=ru в Actions).
 * На клиенте и сервере константа одинаковая — ветвлений в рантайме нет.
 */
import { en } from '../i18n/en';
import { ru } from '../i18n/ru';

export type Lang = 'en' | 'ru';

export const lang: Lang = import.meta.env.PUBLIC_LANG === 'ru' ? 'ru' : 'en';

export const t = lang === 'ru' ? ru : en;

export type Dict = typeof en;

// Полнота словаря: ru обязан иметь ровно те же ключи, что и en.
// Недостающий или лишний ключ — ошибка компиляции, а не битая кнопка на проде.
const _completeness: Record<keyof Dict, string> = ru;
void _completeness;
