import { describe, expect, it } from 'vitest';
import { followersWord, formatFollowers, postsWord } from '../../src/lib/format';

// Сборка по умолчанию - en: все тесты пинают en-ветки форматтеров.
// RU-формы покрыты инвариантом словаря (i18n.test.ts) и e2e-сборкой.

describe('formatFollowers', () => {
  it('small numbers stay as-is', () => {
    expect(formatFollowers(0)).toBe('0');
    expect(formatFollowers(606)).toBe('606');
    expect(formatFollowers(999)).toBe('999');
  });

  it('thousands use one decimal or a round K', () => {
    expect(formatFollowers(1234)).toBe('1.2K');
    expect(formatFollowers(12_345)).toBe('12K');
    expect(formatFollowers(9999)).toBe('10K');
  });

  it('millions use one decimal', () => {
    expect(formatFollowers(1_234_567)).toBe('1.2M');
  });
});

describe('plural word forms (en)', () => {
  it('followers: singular only for 1', () => {
    expect(followersWord(1)).toBe('follower');
    expect(followersWord(0)).toBe('followers');
    expect(followersWord(2)).toBe('followers');
    expect(followersWord(1200)).toBe('followers');
  });

  it('posts: singular only for 1', () => {
    expect(postsWord(1)).toBe('post');
    expect(postsWord(3)).toBe('posts');
  });
});
