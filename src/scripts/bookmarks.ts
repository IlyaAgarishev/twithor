/**
 * Закладки: клиентское хранилище в localStorage (сайт статический).
 * Ключ — список id постов из коллекции content.
 */
const KEY = 'twithor:bookmarks';

export function getBookmarks(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function hasBookmark(id: string): boolean {
  return getBookmarks().includes(id);
}

/** Переключает закладку, возвращает новое состояние (true = сохранена).
 *  Свежая закладка кладётся в начало списка — вверху страницы закладок будут
 *  самые последние нажатия. */
export function toggleBookmark(id: string): boolean {
  const saved = getBookmarks();
  const willSave = !saved.includes(id);
  const next = willSave ? [id, ...saved] : saved.filter((x) => x !== id);
  localStorage.setItem(KEY, JSON.stringify(next));
  return willSave;
}

/** Проставляет кнопкам закладок актуальное is-saved по хранилищу. */
export function restoreBookmarkButtons(): void {
  document.querySelectorAll<HTMLElement>('[data-post-id]').forEach((scope) => {
    const button = scope.querySelector<HTMLButtonElement>('.action-bookmark');
    if (!button) return;
    const saved = hasBookmark(scope.dataset.postId);
    button.classList.toggle('is-saved', saved);
    button.setAttribute('aria-pressed', String(saved));
  });
}

/**
 * Глобальный тоггл: клик по кнопке закладки внутри блока с data-post-id
 * сохраняет/убирает пост и дергает событие bookmarks:change.
 */
export function initBookmarks(): void {
  document.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.action-bookmark');
    if (!button) return;
    const scope = button.closest<HTMLElement>('[data-post-id]');
    if (!scope?.dataset.postId) return;

    const id = scope.dataset.postId;
    const saved = toggleBookmark(id);
    button.classList.toggle('is-saved', saved);
    button.setAttribute('aria-pressed', String(saved));
    document.dispatchEvent(new CustomEvent('bookmarks:change', { detail: { id, saved } }));
  });

  restoreBookmarkButtons();
}
