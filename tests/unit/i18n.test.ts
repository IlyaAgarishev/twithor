import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { ru } from '../../src/i18n/ru';

// Контракт из src/lib/i18n.ts: словари обязаны иметь ровно один и тот же
// набор ключей. На билде это ловит TypeScript (Record<keyof Dict, string>),
// здесь - рантайм-гвард, чтобы сломаться на тесте, а не на код-ревью.

describe('dictionary completeness', () => {
  it('en and ru have exactly the same key set', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });

  it('every value in both dictionaries is a string', () => {
    for (const dict of [en, ru] as const) {
      for (const [key, value] of Object.entries(dict)) {
        expect(typeof value, `${key}`).toBe('string');
      }
    }
  });
});
