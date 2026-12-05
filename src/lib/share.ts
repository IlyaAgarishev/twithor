/**
 * Ссылки «Поделиться» — собираются на билде из canonical-адреса поста
 * (src/components/FeedPost.astro и src/pages/post/[slug].astro).
 * Соцсети и формат URL живут здесь, а не в двух местах.
 */

export interface ShareLinks {
  linkedin: string;
  x: string;
  facebook: string;
  telegram: string;
  /** Не задан — пункта WhatsApp в поповере не будет */
  whatsapp?: string;
}

export function buildShareLinks(
  postUrl: URL | string,
  title: string,
  { whatsapp = true }: { whatsapp?: boolean } = {},
): ShareLinks {
  const url = encodeURIComponent(postUrl.toString());
  const text = encodeURIComponent(title);

  return {
    telegram: `https://t.me/share/url?url=${url}&text=${text}`,
    x: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
    whatsapp: whatsapp ? `https://wa.me/?text=${text}%20${url}` : undefined,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
  };
}
