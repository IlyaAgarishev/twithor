# [Twithor](https://twithor.com/)

A social-network-style blog where every post is **zero-runtime**: the browser
receives finished HTML and almost no JavaScript. No framework, no hydration,
no virtual DOM, no rehydration waterfall - just bytes, ready the moment they
arrive.

![Twithor home feed](docs/png/home.png)

## Why Twithor is sooo cool ?

The name is its own marketing: **Twix + Thor**, one letter away from
_Twitter_ - a feed that looks like a social network, called like one.
The logo is literally the formula:

![The name](docs/png/name.png)

## Why Twithor is so fast ?

Straight to the point: **there is no React in this project. There is no Vue.
There is no framework at all - no hydration, no virtual DOM, no runtime to
ship.** This is a full social-network-style blog (feed, posts, bookmarks,
sharing, modals, a lightbox) and the _entire site_ carries **6.6 KB of
JavaScript, gzipped - less than one React button.** For its functionality
this is the absolute ceiling of lightweight: the project doesn't just load
fast, it _flies_ - every page is pre-rendered HTML that is interactive the
moment it arrives, because the browser has nothing left to do.

For what this site does, this is the most brilliant strategy possible:
**all the expensive work happens exactly once, at build time - the reader's
device only paints.**

![Twithor in one card](docs/png/architecture-simple.png)

How the pipeline is arranged, stage by stage - the build compiles _everything_
(HTML, CSS, images, code highlighting, social cards), the edge serves finished
pages, and there is no expensive step anywhere on the hot path:

![Twithor architecture: zero-runtime pipeline](docs/png/architecture.png)

## Core Web Vitals

Measured **live on production** (fresh load, PerformanceObserver), not on a
tuned benchmark:

| Metric | Value       | Why                                                                                                                                            |
| ------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| TTFB   | **50 ms**   | Static HTML served from the edge - nothing to compute                                                                                          |
| LCP    | **100 ms**  | The LCP element rides in the first HTML with `fetchpriority="high"`; fonts preloaded - no waterfall                                            |
| FCP    | **104 ms**  | Content paints immediately - the page arrives complete                                                                                         |
| CLS    | **0.000**   | Every image carries `width`/`height`, the header height is reserved, `scrollbar-gutter: stable` kills the scrollbar jump, nothing injects late |
| INP    | **instant** | ~3 KB of delegated listeners handle a click in under a millisecond of JS - there is no framework re-render to schedule                         |

Lighthouse on production: **SEO 100 · Best Practices 100** - the head ships
complete, crawlable and safe by default. The page doesn't hydrate into being
fast; **it is born fast.**

![Rendering speed](docs/png/vitals.png)

## The numbers

Real production bytes from `dist/` - the entire site, summed:

| Metric                                                 | Value                             |
| ------------------------------------------------------ | --------------------------------- |
| Client JS for the **entire site** (all pages combined) | **12.3 KB raw / 6.6 KB gzipped**  |
| Client JS a visitor actually downloads per page        | **~3 KB gzipped**                 |
| Framework runtime shipped to the client                | **0 bytes**                       |
| Hydrated components                                    | **0**                             |
| HTML per page                                          | **~10 KB raw / ~4 KB gzipped**    |
| CSS (one hashed file, cached for a year)               | **63.5 KB raw / 22.2 KB gzipped** |
| Cold-load payload saved by the media pipeline          | **−1.2 MB**                       |
| Runtime dependencies in the browser                    | **0**                             |

![The numbers](docs/png/numbers.png)

## Zero-JavaScript architecture

The single biggest performance decision: **there is no client framework.**
React used to be in this project and was cut - it dragged ~66 KB gzipped
(React + react-dom) onto every page for one "contact the author" button.
Today all interactivity is hand-written TypeScript:

- **~7 KB of source** for every interactive feature: bookmarks, copy-to-clipboard,
  popovers, modals, a lightbox slider;
- **delegated events** - one listener per feature, not one per element;
- the lightbox uses native `scroll-snap`; the "gif" animations are plain
  `<video autoplay muted loop playsinline>` the browser plays itself;
- Astro's component model means **what renders is what ships** - the HTML
  leaves the build byte-for-byte identical to what the browser paints, so
  the page is interactive when its HTML arrives: **time-to-interactive ≈
  time-to-first-byte**.

![Zero-JavaScript architecture](docs/png/zero-js.png)

## Instant navigation: prefetch

Every link on the site prefetches on **hover** (Astro `prefetchAll`).
The visitor's cursor lands on a link - and the next page's HTML is already
streaming into the cache before the click happens. Since the whole site is
static, this costs ~1 KB of configuration and makes navigation feel instant:
the click only paints, it doesn't wait for the network.

| Aspect                             | Value                             |
| ---------------------------------- | --------------------------------- |
| Cost of the entire prefetch system | **~1 KB**                         |
| Waiting after the click            | **0 ms - HTML is already there**  |
| Trigger                            | **hover - intent is predictable** |

![Prefetch](docs/png/prefetch.png)

## Work at build time, not in the browser

Anything that _can_ happen at build time _does_ happen at build time:

- **Syntax highlighting** - Shiki bakes fully-styled, tokenized code into
  the HTML. Zero highlighter JS at runtime, zero flash of unstyled code.
- **Responsive images** - Astro Image transcodes every picture to WebP,
  sized exactly to its slot on the page, with `srcset` + `densities`
  variants for retina screens. A 147 KB original avatar ships as **0.3 KB**.
- **Content pipeline** - MDX posts validated by zod schemas; broken
  frontmatter fails the build, never the page.
- **Type-safe i18n** - the build language is statically pinned via
  `vite.define`, and the second locale dictionary is type-checked against
  the first: a missing key is a _compile error_, not a broken button.
- **OG images** - a headless-Chromium pipeline (`npm run og`) screenshots
  real page templates at 1200×630, so share cards are WYSIWYG.
- **Build-time guards** - `check-media` and `check-og` keep the asset set
  complete. Bad content never reaches production silently.

![Build-time work](docs/png/build-time.png)

## The media pipeline

Animated GIFs/WebP encode every frame independently; H.264 stores only the
delta between frames. So every "heavy gif" is converted to mp4 with ffmpeg
and rendered as a looping muted video:

| Asset           | Before      | After                    |
| --------------- | ----------- | ------------------------ |
| Hero animation  | 567 KB webp | **108 KB mp4 (−81%)**    |
| 404 animation   | 874 KB webp | **144 KB mp4 (−83%)**    |
| Original avatar | 147 KB jpg  | **0.3 KB WebP at 116px** |

Cold load with two animations: **−1.2 MB**. Each video ships with a 7-15 KB
poster that paints instantly - never a gray box on mobile.
`fetchpriority="high"` on the LCP element, `lazy` everywhere else.

![Media pipeline](docs/png/media.png)

## Fonts and assets that don't cost anything

- **Self-hosted** Inter & JetBrains Mono (Fontsource): no Google Fonts
  request, no third-party handshake, no render-blocking stylesheet from
  another origin;
- WOFF2 files are `preload`-ed, so text renders without a FOUT jump;
- the logo is preloaded with a `srcset` matching the header - no flash on
  page transitions;
- the favicon is an **inline SVG data-URI**: zero requests.

![Fonts and assets](docs/png/fonts.png)

## Caching and delivery

Deployed on **Vercel**, so the edge CDN comes out of the box: every page is
served from the nearest edge location, static and pre-rendered. The cache
strategy is deliberate, in `vercel.json`:

| Content                                        | Cache-Control                 | Why                                                                                                    |
| ---------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `/_astro/*` (hashed JS, CSS, WebP, WOFF2, mp4) | `max-age=31536000, immutable` | Filenames contain a content hash → change the file, the URL changes → caches never need to re-validate |
| HTML, RSS, sitemap                             | `max-age=0, must-revalidate`  | Readers see new posts the second a deploy lands                                                        |

Repeat visits after the first one download **almost nothing** - the entire
asset set is already in the browser cache, valid for a year.

![Caching and delivery](docs/png/cache.png)

## SEO: fully covered, statically

Every page ships a complete, correct head - rendered at build time,
crawlable by anything:

- `canonical` on every page;
- Open Graph + Twitter Card (`summary_large_image`) with per-post
  generated images;
- **JSON-LD**: `WebSite` on every page, `BlogPosting` with `datePublished`
  on articles;
- generated `sitemap.xml`, `robots.txt`, full-text **RSS**;
- semantic HTML (`article`, `nav`, `time`), a screen-reader-only `h1`,
  zero cookie banners, zero consent walls - nothing between the crawler
  and the content;
- every response is pre-rendered: crawlers get the full HTML on the first
  byte, no CSR race, no "waiting for JavaScript to render the page".

![SEO](docs/png/seo.png)

## The stack

| Layer             | Choice                                 | Why                                      |
| ----------------- | -------------------------------------- | ---------------------------------------- |
| Framework         | **Astro 5**                            | Static-first, zero runtime, perfect HTML |
| Content           | **MDX + zod**                          | Typed content collections, fail at build |
| Interactivity     | **Vanilla TypeScript**                 | ~7 KB instead of ~66 KB of framework     |
| Code highlighting | **Shiki**                              | Build-time, pixel-perfect, zero runtime  |
| Fonts             | **Fontsource (Inter, JetBrains Mono)** | Self-hosted, preloaded                   |
| Media             | **sharp + ffmpeg**                     | WebP everywhere, gif→mp4 conversions     |
| Social images     | **Puppeteer pipeline**                 | WYSIWYG OG cards at build                |
| Hosting           | **Vercel**                             | Edge CDN + smart caching out of the box  |

No UI framework. No state library. No CSS framework. Nothing here exists
to be removed later.

![The stack](docs/png/stack.png)

## Trade-offs (yes, they exist)

Honest engineering: every decision has a price, and the price is accepted
_on purpose_:

- **Zero-runtime means zero client state.** There is deliberately no complex
  client-side logic. If a feature ever needs it (live comments, an editor),
  Astro islands load a framework _only there_ - the rest of the site stays
  0 KB. The architecture scales to that without a rewrite.
- **Static output means no server logic.** Bookmarks are localStorage;
  anything genuinely dynamic would need an API. For a content site this
  trade-off is the whole point.
- **~7 KB of vanilla TypeScript has no framework guardrails.** Mitigated by
  small scope, types everywhere, delegated events - and zero dependencies
  to upgrade.
- **OG images ship at full quality (~160 KB).** Deliberate: crawlers fetch
  them, readers never do. A crisp share card beats a few hundred KB that
  never hit the page.
- **Hover-prefetch requests pages that may never be opened.** Each costs
  ~4 KB gzipped HTML, and repeat visits ride the immutable cache anyway.

The point: **speed here is not an accident - it is a set of accepted
trade-offs, each with a reason.**

![Trade-offs](docs/png/trade-offs.png)

## The whole machine

All of it, in one picture - every layer of the project, from the article
file to the reader's screen:

![The whole machine](docs/png/whole-machine.png)

---

**PS** - want to see the **first version of Twithor**, the one I made
**8 years ago** :D ? → [github.com/IlyaAgarishev/twithor-old](https://github.com/IlyaAgarishev/twithor-old)
