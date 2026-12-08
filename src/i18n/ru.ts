/**
 * Русский словарь интерфейса (twithor.ru).
 * Ключи обязаны совпадать с en.ts — проверка на компиляции в src/lib/i18n.ts.
 * Имена (Ilya Agarishev, Dan Abramov...) не переводим сознательно.
 */
export const ru = {
  // Навигация
  menu: 'Меню',
  backToTop: 'Twithor — наверх',
  home: 'Главная',
  trending: 'Тренды',
  bookmarks: 'Закладки',
  author: 'Автор',
  back: 'Назад',

  // Автор
  writeAuthor: 'Написать автору',
  follow: 'Читать',
  following: 'Читаю',
  whoToFollow: 'Кого читать',
  verified: 'Верифицированный аккаунт',
  authorProfileAria: 'Профиль автора',
  authorOpenPhotos: 'Открыть фото — Ilya Agarishev',
  authorPhotos: 'Фото — Ilya Agarishev',
  prevPhoto: 'Предыдущее фото',
  nextPhoto: 'Следующее фото',
  followers: 'подписчиков',
  // Предлог в счётчике «N подписчиков на github»
  githubOn: 'на',

  // Лента и карточки
  minRead: 'мин чтения',
  pinned: 'Закреплено',
  share: 'Поделиться',
  copyLink: 'Копировать ссылку',
  copied: 'Скопировано',
  copy: 'Копировать',
  copyCode: 'Копировать код',
  copyEmail: 'Скопировать email',
  emailCopied: 'Email скопирован',
  addToBookmarks: 'В закладки',
  removeFromBookmarks: 'Убрать из закладок',
  showMore: 'Показать ещё',
  indexSrTitle: 'Twithor — блог о разработке',
  indexMetaDescription:
    'Twithor — минималистичная лента о разработке: код, разборы и короткие заметки без SEO-шума.',

  // Ссылки в подвале колонок
  about: 'О блоге',
  rules: 'Правила',
  contacts: 'Контакты',
  privacy: 'Конфиденциальность',
  accessibility: 'Доступность',

  // Страница «Контакты»
  contactsMetaTitle: 'Контакты — Twithor',
  contactsLead: 'По рабочим вопросам — сюда:',
  contactsCodeProjects: 'Код и проекты —',

  // RSS и страница автора
  rssTitle: 'Twithor — блог о разработке',
  rssDescription: 'Код, глубокие разборы и короткие заметки без SEO-шума.',
  authorMetaDescription: 'Ilya Agarishev — Senior Frontend Engineer. Создатель блога Twithor.',
  authorBio:
    'Senior Frontend Engineer. 8 лет опыта в крупных финтех-компаниях. Влюблён в код и стартапы с детства. Фанат веб-дизайна и дизайн-систем. Делаю Twithor.',

  // Дефолтная OG-карточка (шаблон /og/, скриншотит npm run og / og:ru)
  ogTagline: 'Блог о разработке и бизнесе.',
  // Видимое имя автора в профиле (RU-версия по-русски, handle и ог не трогаем)
  authorName: 'Илья Агарышев',
  // Подпись в подвале страниц
  production: 'продакшн Ильи Агарышева.',

  // Страница «Тренды»
  trendingSubtitle: 'О чём все говорят прямо сейчас',
  trendingMetaTitle: 'Тренды — Twithor',
  trendingMetaDescription: 'Тренды Twithor: о чём сейчас говорят в ленте и кого читать.',

  // Страница «Закладки»
  bookmarksMetaTitle: 'Закладки — Twithor',
  bookmarksMetaDescription: 'Твои закладки на Twithor.',
  bookmarksSubtitle: 'Сохранённое видишь только ты',
  bookmarksEmptyTitle: 'Закладок пока нет.',
  bookmarksEmptyText: 'Ткни в иконку закладки под постом в ленте — и он появится здесь.',

  // Страница 404
  notFoundMetaTitle: 'Страница не найдена — Twithor',
  notFoundMetaDescription: 'Этой страницы нет на Twithor.',
  notFoundError: 'Ошибка 404',
  notFoundTitle: 'Страница не найдена',
  notFoundLead: 'Похоже, я ещё готовлю этот пост в лабе :D',
  notFoundButton: 'На главную 🚀',
  notFoundCaption: 'Где я?',
  notFoundAlt: 'Растерянный Траволта озирается',
};
