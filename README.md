# Why Twithor is so fast ?

Twithor is a social-network-style blog where every post is **zero-runtime**:
the browser receives finished HTML and almost no JavaScript. No framework,
no hydration, no virtual DOM, no rehydration waterfall — just bytes, ready
the moment they arrive.

Everything below is measured on the production build (`dist/`), not estimated.

## Architecture in one picture

Straight to the point: **there is no React in this project. There is no Vue.
There is no framework at all — no hydration, no virtual DOM, no runtime to
ship.** This is a full social-network-style blog (feed, posts, bookmarks,
sharing, modals, a lightbox) and the *entire site* carries **6.6 KB of
JavaScript, gzipped — less than one React button.** For its functionality
this is the absolute ceiling of lightweight: the project doesn't just load
fast, it *flies* — every page is pre-rendered HTML that is interactive the
moment it arrives, because the browser has nothing left to do.

For what this site does, this is the most brilliant strategy possible:
**all the expensive work happens exactly once, at build time — the reader's
device only paints.**

![Twithor in one card](docs/png/architecture-simple.png)

How the pipeline is arranged, stage by stage — the build compiles *everything*
(HTML, CSS, images, code highlighting, social cards), the edge serves finished
pages, and there is no expensive step anywhere on the hot path:

![Twithor architecture: zero-runtime pipeline](docs/png/architecture.png)

## The numbers

Real production bytes from `dist/` — the entire site, summed:

![The numbers](docs/png/numbers.png)

## Zero-JavaScript architecture

The single biggest performance decision, and what replaced the framework:

![Zero-JavaScript architecture](docs/png/zero-js.png)

## Instant navigation: prefetch

Why clicking a link feels instant:

![Prefetch](docs/png/prefetch.png)

## Work at build time, not in the browser

Anything that *can* happen at build time *does* happen at build time:

![Build-time work](docs/png/build-time.png)

## The media pipeline

Animations, images, and the cold-load payoff:

![Media pipeline](docs/png/media.png)

## Fonts and assets that don't cost anything

Nothing on the critical path talks to a third party:

![Fonts and assets](docs/png/fonts.png)

## Caching and delivery

The cache strategy in `vercel.json`, on the Vercel edge CDN:

![Caching and delivery](docs/png/cache.png)

## SEO: fully covered, statically

Every page ships a complete, correct head — rendered at build time,
crawlable by anything:

![SEO](docs/png/seo.png)

## The stack

Every choice exists to remove work from the browser:

![The stack](docs/png/stack.png)

## The name: Twix + Thor

The design is genius marketing too — starting with the name itself:
**Twithor = Twix + Thor**, one letter away from *Twitter*:

![The name](docs/png/name.png)

## The whole machine

All of it, in one picture — every layer of the project, from the article
file to the reader's screen:

![The whole machine](docs/png/whole-machine.png)

---

Sources for every diagram: `docs/html/*.html` (open in a browser,
`docs/html/style.css` holds the shared look) → screenshot → `docs/png/`.

---

**PS** — want to see the **first version of Twithor**, the one I made
**8 years ago** :D ? → [github.com/IlyaAgarishev/twithor-old](https://github.com/IlyaAgarishev/twithor-old)
