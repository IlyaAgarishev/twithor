import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { isPublished, stripTags } from '../lib/feed';
import { t } from '../lib/i18n';
import { POSTS_COLLECTION } from '../lib/content';

export async function GET(context) {
  const posts = (await getCollection(POSTS_COLLECTION, isPublished)).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );

  return rss({
    title: t.rssTitle,
    description: t.rssDescription,
    site: context.site,
    items: posts.map((post) => ({
      title: post.data.title,
      description: stripTags(post.data.lead),
      pubDate: post.data.pubDate,
      link: `/post/${post.id}/`,
    })),
  });
}
