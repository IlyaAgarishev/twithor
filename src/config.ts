/**
 * Константы проекта в одном месте: автор, сайт, год копирайта.
 * Если значение надо поменять — меняется здесь, а не в пяти файлах.
 */

export const AUTHOR = {
  /** Видимое имя автора (в профиле RU-сборки — по-русски: ключ authorName в словаре) */
  name: 'Ilya Agarishev',
  /** Хэндл в правой колонке и профиле */
  handle: '@ilya_agarishev',
  /** Email в модалке «Написать автору» и в профиле */
  email: 'ilyagarishev@gmail.com',
  /** Логин на GitHub: счётчик подписчиков (билд + клиент) и ссылка в профиле */
  githubUser: 'IlyaAgarishev',
  githubUrl: 'https://github.com/IlyaAgarishev',
} as const;

export const SITE = {
  /** Имя сайта: og:site_name, JSON-LD, суффиксы <title> */
  name: 'Twithor',
} as const;

/** Год копирайта в подвалах страниц: считается на билде, в HTML уезжает числом. */
export const copyrightYear = new Date().getFullYear();
