import { describe, expect, it } from 'vitest';
import { buildShareLinks } from '../../src/lib/share';

const URL_IN = 'https://twithor.com/post/hello-world/';
const TITLE = 'Hi & bye?';

describe('buildShareLinks', () => {
  it('encodes url and title into every share target', () => {
    const links = buildShareLinks(URL_IN, TITLE);
    const enc = encodeURIComponent(URL_IN);
    const text = encodeURIComponent(TITLE);

    expect(links.x).toBe(`https://twitter.com/intent/tweet?url=${enc}&text=${text}`);
    expect(links.telegram).toBe(`https://t.me/share/url?url=${enc}&text=${text}`);
    expect(links.linkedin).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`);
    expect(links.facebook).toBe(`https://www.facebook.com/sharer/sharer.php?u=${enc}`);
    expect(links.whatsapp).toBe(`https://wa.me/?text=${text}%20${enc}`);
  });

  it('whatsapp: false removes the whatsapp item, others stay', () => {
    const links = buildShareLinks(URL_IN, TITLE, { whatsapp: false });
    expect(links.whatsapp).toBeUndefined();
    expect(links.x).toBeTruthy();
    expect(links.linkedin).toBeTruthy();
  });
});
