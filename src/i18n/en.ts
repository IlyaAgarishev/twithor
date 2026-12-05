/**
 * Английский словарь интерфейса (twithor.com, дефолтная сборка).
 * Ключи — источник правды: словарь ru.ts обязан иметь ровно те же ключи
 * (проверка на компиляции — в src/lib/i18n.ts).
 */
export const en = {
  // Навигация
  menu: 'Menu',
  backToTop: 'Twithor — back to top',
  home: 'Home',
  trending: 'Trending',
  bookmarks: 'Bookmarks',
  author: 'Author',
  back: 'Back',

  // Автор
  writeAuthor: 'Message the author',
  follow: 'Follow',
  following: 'Following',
  whoToFollow: 'Who to follow',
  verified: 'Verified account',
  authorProfileAria: 'Author profile',
  authorOpenPhotos: 'Open photos — Ilya Agarishev',
  authorPhotos: 'Photos — Ilya Agarishev',
  prevPhoto: 'Previous photo',
  nextPhoto: 'Next photo',
  followers: 'followers',
  // Предлог в счётчике «N followers on github»
  githubOn: 'on',

  // Лента и карточки
  minRead: 'min read',
  pinned: 'Pinned',
  share: 'Share',
  copyLink: 'Copy link',
  copied: 'Copied',
  copy: 'Copy',
  copyCode: 'Copy code',
  copyEmail: 'Copy email',
  emailCopied: 'Email copied',
  addToBookmarks: 'Add to bookmarks',
  removeFromBookmarks: 'Remove bookmark',
  showMore: 'Show more',
  indexSrTitle: 'Twithor — a blog about development',
  indexMetaDescription:
    'Twithor — a minimal feed about development: code, deep dives, and short notes without the SEO noise.',

  // Ссылки в подвале колонок
  about: 'About',
  rules: 'Rules',
  contacts: 'Contacts',
  privacy: 'Privacy',
  accessibility: 'Accessibility',

  // Страница «Контакты»
  contactsMetaTitle: 'Contacts — Twithor',
  contactsLead: 'For business inquiries, reach out here:',
  contactsCodeProjects: 'Code and projects —',

  // RSS и страница автора
  rssTitle: 'Twithor — a blog about development',
  rssDescription: 'Code, deep dives, and short notes without the SEO noise.',
  authorMetaDescription: 'Ilya Agarishev — Senior Frontend Engineer. Creator of the Twithor blog.',
  authorBio:
    'Senior Frontend Engineer. 8 years of experience across major fintech companies. Hooked on coding and startups since I was a kid. Deeply passionate about web design and building design systems. Creator of Twithor.',

  // Дефолтная OG-карточка (шаблон /og/, скриншотит npm run og / og:ru)
  ogTagline: 'Ilya Agarishev’s personal blog',
  // Видимое имя автора в профиле (RU-версия по-русски, handle и ог не трогаем)
  authorName: 'Ilya Agarishev',
  // Подпись в подвале страниц
  production: 'a Ilya Agarishev production.',

  // Страница «Тренды»
  trendingSubtitle: 'What everyone is talking about right now',
  trendingMetaTitle: 'Trending — Twithor',
  trendingMetaDescription: 'Twithor trends: what the feed is talking about right now, and who to read.',

  // Страница «Закладки»
  bookmarksMetaTitle: 'Bookmarks — Twithor',
  bookmarksMetaDescription: 'Your bookmarks on Twithor.',
  bookmarksSubtitle: 'Only you can see what you save',
  bookmarksEmptyTitle: 'No bookmarks yet.',
  bookmarksEmptyText: 'Tap the bookmark icon under a post in the feed, and it will appear here.',

  // Страница 404
  notFoundMetaTitle: 'Page not found — Twithor',
  notFoundMetaDescription: "This page doesn't exist on Twithor.",
  notFoundError: 'Error 404',
  notFoundTitle: 'Page not found',
  notFoundLead: "Maybe I'm still cooking it up in the lab :D",
  notFoundButton: 'Go to the homepage 🚀',
  notFoundCaption: 'Where am I?',
  notFoundAlt: 'Confused Travolta looking around',
};
