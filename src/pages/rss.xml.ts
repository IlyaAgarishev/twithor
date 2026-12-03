import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { isPublished, stripTags } from '../lib/feed';

export async function GET(context) {
  const posts = (await getCollection('posts', isPublished)).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );

  return rss({
    title: 'Twithor — a blog about development',
    description: 'Code, deep dives, and short notes without the SEO noise.',
    site: context.site,
    items: posts.map((post) => ({
      title: post.data.title,
      description: stripTags(post.data.lead),
      pubDate: post.data.pubDate,
      link: `/post/${post.id}/`,
    })),
  });
}
