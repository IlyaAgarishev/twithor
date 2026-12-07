import { afterEach, describe, expect, it, vi } from 'vitest';

// getGithubFollowers держит TTL-кэш на уровне модуля, поэтому для каждого
// сценария модуль переимпортируется с чистым кэшем (vi.resetModules).

const importFresh = async () => {
  vi.resetModules();
  return import('../../src/lib/github');
};

const jsonResponse = (body: unknown, ok = true) =>
  ({
    ok,
    json: async () => body,
  }) as unknown as Response;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getGithubFollowers', () => {
  it('returns the followers count on a valid API response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ followers: 421 })),
    );
    const { getGithubFollowers } = await importFresh();
    await expect(getGithubFollowers()).resolves.toBe(421);
  });

  it('rejects non-numeric followers as unavailable (null)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ followers: 'many' })),
    );
    const { getGithubFollowers } = await importFresh();
    await expect(getGithubFollowers()).resolves.toBeNull();
  });

  it('degrades gracefully: network error -> null, no throw', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { getGithubFollowers } = await importFresh();
    await expect(getGithubFollowers()).resolves.toBeNull();
  });

  it('non-ok status -> null', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, false)));
    const { getGithubFollowers } = await importFresh();
    await expect(getGithubFollowers()).resolves.toBeNull();
  });
});
