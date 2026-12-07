import { describe, expect, it } from 'vitest';
import { NAV_ITEMS } from '../../src/lib/nav';

describe('NAV_ITEMS', () => {
  it('has unique keys and absolute site hrefs', () => {
    const keys = NAV_ITEMS.map((item) => item.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const item of NAV_ITEMS) {
      expect(item.href.startsWith('/')).toBe(true);
      expect(item.icon).toMatch(/^<(path|circle)/);
    }
  });

  it('exposes the four core destinations', () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(hrefs).toEqual(['/', '/trending/', '/bookmarks/', '/author/']);
  });
});
