import { expect, test } from '@playwright/test';

// Критические пользовательские сценарии сайта, прогоняются на свежем
// прод-билде в двух проекциях: desktop и mobile.

test.describe('feed', () => {
  test('home feed renders posts', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Twithor/i);
    await expect(page.locator('article.post')).not.toHaveCount(0);
    await expect(page.locator('.feed article.post').first()).toBeVisible();
  });

  test('"show more" reveals hidden posts', async ({ page }) => {
    await page.goto('/');
    const loadMore = page.locator('.load-more');
    test.skip((await loadMore.count()) === 0, 'not enough posts for pagination');
    const before = await page.locator('article.post:visible').count();
    await loadMore.click();
    const after = await page.locator('article.post:visible').count();
    expect(after).toBeGreaterThan(before);
  });

  test('a post opens from the feed with title and back link', async ({ page }) => {
    await page.goto('/');
    const href = await page
      .locator('article.post a.post-stretch')
      .first()
      .getAttribute('href');
    await page.goto(href!);
    await expect(page.locator('h1.article-title')).toBeVisible();
    await expect(page.locator('.page-back')).toBeVisible();
  });
});

test.describe('bookmarks', () => {
  test('bookmark roundtrip: feed -> localStorage -> bookmarks page', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('article.post:not([hidden])').first();
    const id = await card.getAttribute('data-post-id');
    const button = card.locator('.action-bookmark');

    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');

    const stored = await page.evaluate(() => localStorage.getItem('twithor:bookmarks'));
    expect(stored).toContain(id!);

    await page.goto('/bookmarks/');
    await expect(
      page.locator(`article.snippet[data-post-id="${id}"]`),
    ).toBeVisible();
  });
});

test.describe('overlays', () => {
  test('share popover opens and closes with Escape', async ({ page }) => {
    await page.goto('/');
    const wrap = page.locator('.share-wrap').first();
    const button = wrap.locator('.action-share');
    const popover = wrap.locator('.share-popover');

    await button.click();
    await expect(popover).toHaveClass(/is-open/);
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');
    await expect(popover).not.toHaveClass(/is-open/);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('mobile burger menu opens and closes with Escape', async ({ page }) => {
    test.skip(!page.viewportSize() || page.viewportSize()!.width >= 700, 'burger is mobile-only');
    await page.goto('/');
    await page.locator('.burger').click();
    await expect(page.locator('.header-menu')).toHaveClass(/is-open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.header-menu')).not.toHaveClass(/is-open/);
  });
});
