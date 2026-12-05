/**
 * Навигация сайта в одном месте: сайдбар (десктоп) и бургер-меню в шапке
 * (мобилка) рендерят одни и те же ссылки из этого списка.
 * Подписи берутся из словаря по ключу (t.home, t.trending, ...),
 * иконка — это внутренности <svg viewBox="0 0 24 24">.
 */

export interface NavItem {
  key: 'home' | 'trending' | 'bookmarks' | 'author';
  href: string;
  icon: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    key: 'home',
    href: '/',
    icon: '<path d="M4 10.5 12 3.8l8 6.7V20a1 1 0 0 1-1 1h-4.6v-6.2H9.6V21H5a1 1 0 0 1-1-1z"/>',
  },
  {
    key: 'trending',
    href: '/trending/',
    icon: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  },
  {
    key: 'bookmarks',
    href: '/bookmarks/',
    icon: '<path d="M18 21l-6-4-6 4V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5z"/>',
  },
  {
    key: 'author',
    href: '/author/',
    icon: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
  },
];
