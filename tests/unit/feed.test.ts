import { describe, expect, it } from 'vitest';
import {
  formatDate,
  pickTrends,
  readingMinutes,
  relativeTime,
  snippetTextHtml,
  stripTags,
} from '../../src/lib/feed';

type Post = Parameters<typeof pickTrends>[0][number];
const post = (pubDate: string, trend = false): Post =>
  ({ data: { pubDate: new Date(pubDate), trend } }) as Post;

describe('stripTags', () => {
  it('removes html tags, keeps text', () => {
    expect(stripTags('<a href="#">x</a> and <b>y</b>')).toBe('x and y');
  });
});

describe('formatDate', () => {
  it('formats en dates from the UTC part (no timezone drift)', () => {
    expect(formatDate(new Date('2026-09-18T00:00:00Z'))).toBe('September 18, 2026');
    expect(formatDate(new Date('2026-12-07T23:30:00Z'))).toBe('December 7, 2026');
  });
});

describe('relativeTime', () => {
  it('reports whole minutes', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(relativeTime(new Date('2026-12-07T11:55:00Z'), now)).toBe('5 min');
  });

  it('never shows less than a minute', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(relativeTime(new Date('2026-12-07T12:00:30Z'), now)).toBe('1 min');
  });
});

describe('readingMinutes', () => {
  it('empty body still costs a minute', () => {
    expect(readingMinutes(undefined)).toBe(1);
    expect(readingMinutes('')).toBe(1);
  });

  it('counts prose words plus code lines separately', () => {
    // 170 слов прозы = 60 сек, 8 строк кода = 24 сек -> ceil(84/60) = 2
    const prose = Array.from({ length: 170 }, (_, i) => `word${i}`).join(' ');
    const code = '```\n' + Array.from({ length: 8 }, (_, i) => `line${i}();`).join('\n') + '\n```';
    expect(readingMinutes(`${prose}\n${code}`)).toBe(2);
  });

  it('excludes import/export lines from the word count', () => {
    const onlyImports = 'import x from "y"\nexport default x';
    expect(readingMinutes(onlyImports)).toBe(1);
  });
});

describe('pickTrends', () => {
  it('prefers trend-marked posts, newest first, up to limit', () => {
    const posts = [
      post('2026-01-01T00:00:00Z'),
      post('2026-03-01T00:00:00Z', true),
      post('2026-02-01T00:00:00Z', true),
      post('2026-04-01T00:00:00Z', true),
    ];
    const picked = pickTrends(posts);
    expect(picked).toHaveLength(3);
    expect(picked.map((p) => p.data.pubDate.getUTCMonth())).toEqual([3, 2, 1]);
  });

  it('falls back to the most recent posts when none are marked', () => {
    const posts = [post('2026-01-01T00:00:00Z'), post('2026-05-01T00:00:00Z'), post('2026-03-01T00:00:00Z')];
    const picked = pickTrends(posts);
    expect(picked).toHaveLength(3);
    expect(picked[0].data.pubDate.getUTCMonth()).toBe(4);
  });
});

describe('snippetTextHtml', () => {
  it('escapes html and wraps `code` into <code>', () => {
    expect(snippetTextHtml('use `fmt()` or <b>lose</b>')).toBe(
      'use <code>fmt()</code> or &lt;b&gt;lose&lt;/b&gt;',
    );
  });
});
