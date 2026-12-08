// Стартовое значение счётчика подписчиков GitHub для статической страницы.
// Живую цифру при каждом открытии страницы обновляет src/scripts/github-followers.ts,
// а здесь мы берём число на этапе сборки — чтобы страница была полезна и без JS,
// и как фолбэк, если GitHub API недоступен.

import { AUTHOR } from '../config';

const API_URL = `https://api.github.com/users/${AUTHOR.githubUser}`;
const TIMEOUT_MS = 5_000;
// в dev-режиме страница рендерится на каждый запрос — не дёргаем API каждый раз
const CACHE_TTL_MS = 10 * 60 * 1_000;

// Дефолт на случай, если API недоступен: страница сразу рендерит это число,
// и при живом обновлении цифра не «прыгает» с прочерка на реальное значение.
export const FOLLOWERS_FALLBACK = 600;

type GithubUser = { followers?: unknown };

let cache: { followers: number | null; at: number } | null = null;

/** Реальное число подписчиков на GitHub. null — если API недоступен. */
export async function getGithubFollowers(): Promise<number | null> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.followers;

  let followers: number | null = null;

  try {
    const res = await fetch(API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'twithor-site',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (res.ok) {
      const data = (await res.json()) as GithubUser;
      if (typeof data.followers === 'number' && Number.isFinite(data.followers)) {
        followers = data.followers;
      }
    }
  } catch {
    followers = null;
  }

  cache = { followers, at: Date.now() };
  return followers;
}
