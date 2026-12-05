// Живой счётчик подписчиков GitHub: обновляем число при каждом открытии
// страницы (и когда пользователь возвращается на вкладку), а не только при сборке.
import { followersWord, formatFollowers } from '../lib/format';
import { AUTHOR } from '../config';

const API_URL = `https://api.github.com/users/${AUTHOR.githubUser}`;
// повторный запрос при возврате на вкладку — не чаще раза в минуту
const REFRESH_AFTER_MS = 60_000;

type GithubUser = { followers?: unknown };

export function initGithubFollowers(): void {
  const countEl = document.querySelector<HTMLElement>('[data-followers-count]');
  const wordEl = document.querySelector<HTMLElement>('[data-followers-word]');
  if (!countEl || !wordEl) return;

  let inFlight = false;
  let lastFetchAt = 0;

  const render = (followers: number) => {
    countEl.textContent = formatFollowers(followers);
    wordEl.textContent = followersWord(followers);
  };

  const refresh = async () => {
    if (inFlight) return;
    inFlight = true;
    lastFetchAt = Date.now();

    try {
      const res = await fetch(API_URL, {
        headers: { Accept: 'application/vnd.github+json' },
        // GitHub кэширует ответ на минуту — для актуальной цифры это не нужно
        cache: 'no-store',
      });
      if (!res.ok) return;

      const data = (await res.json()) as GithubUser;
      if (typeof data.followers === 'number' && Number.isFinite(data.followers)) {
        render(data.followers);
      }
    } catch {
      // молча оставляем число, отрендеренное при сборке
    } finally {
      inFlight = false;
    }
  };

  void refresh();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastFetchAt < REFRESH_AFTER_MS) return;
    void refresh();
  });

  // вернулись на страницу из bfcache — скрипты заново не запускаются,
  // поэтому обновляем цифру вручную
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void refresh();
  });
}
