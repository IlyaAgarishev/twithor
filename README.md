# [Twithor](https://twithor.com/) - an ultra-lightweight blog.

[![CI](https://github.com/IlyaAgarishev/twithor/actions/workflows/ci.yml/badge.svg)](https://github.com/IlyaAgarishev/twithor/actions/workflows/ci.yml)
[![Deploy](https://github.com/IlyaAgarishev/twithor/actions/workflows/deploy.yml/badge.svg)](https://github.com/IlyaAgarishev/twithor/actions/workflows/deploy.yml)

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
JavaScript, gzipped**. For its functionality this is the practical ceiling
of lightweight: every page is pre-rendered HTML that is interactive the
moment it arrives, because the browser has nothing left to do.

For what this site does, this is the most rational strategy possible:
**all the expensive work happens exactly once, at build time - the reader's
device only paints.**

![Twithor in one picture](docs/png/architecture-simple.png)

How the pipeline is arranged, stage by stage - the build compiles _everything_
(HTML, CSS, images, code highlighting, social cards), the edge serves finished
pages, and there is no expensive step anywhere on the hot path:

![Twithor architecture: zero-runtime pipeline](docs/png/architecture.png)

## Core Web Vitals

Measured, not guessed. Two independent sources:

1. **Live production edge** - TTFB from repeated fresh loads of the deployed
   site (median);
2. **Throttled lab run on the production build** (`npm run build`, served
   locally, Chrome 158 headless) - the same reference device Lighthouse
   uses: Moto G Power emulation, **4x CPU throttle, Fast 3G**.

| Metric      | Value      | Source and meaning                                                                                                     |
| ----------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| TTFB        | **~50 ms** | Live production edge: static HTML, nothing to compute                                                                  |
| LCP         | **~90 ms** | Desktop lab on the production build - hero media rides in the first HTML with `fetchpriority="high"`                   |
| LCP, mobile | **~0.7 s** | Same build, 4x CPU throttle + Fast 3G - well inside Google's 2.5 s "good"                                              |
| CLS         | **0.000**  | `layout-shift` observer on every load: images carry `width`/`height`, `scrollbar-gutter: stable`, nothing injects late |
| TBT         | **0**      | Full load trace: **zero long tasks** - 395 tasks, the largest 13 ms, all JS execution 0.6 ms combined                  |

**On INP:** it is a field metric (p75 of interaction latency) and has no
honest lab stand-in, so no number is claimed. What the architecture
guarantees: there is no framework re-render to schedule, listeners are
delegated (one per feature, not one per element), and the load trace shows
event dispatch completing in microseconds.

![Rendering speed](docs/png/vitals.png)

## The numbers

Real production bytes from `dist/` - reproducible at any time with
`npm run build && npm run measure`:

| Metric                                                 | Value                             |
| ------------------------------------------------------ | --------------------------------- |
| Client JS for the **entire site** (all pages combined) | **12.3 KB raw / 6.6 KB gzipped**  |
| Client JS a visitor actually downloads per page        | **~4 KB gzipped**                 |
| Framework runtime shipped to the client                | **0 bytes**                       |
| Hydrated components                                    | **0**                             |
| HTML per page                                          | **~14 KB raw / ~4 KB gzipped**    |
| CSS (one hashed file, cached for a year)               | **30.7 KB raw / 7.1 KB gzipped**  |
| Cold-load payload saved by the media pipeline          | **-1.2 MB**                       |
| Runtime dependencies in the browser                    | **0**                             |

## Zero-JavaScript architecture

The single biggest performance decision: **there is no client framework.**
React used to be in this project and was cut - it dragged ~66 KB gzipped
(React + react-dom) onto every page for one "contact the author" button.
Today all interactivity is hand-written TypeScript:

- **~11 KB of source** for every interactive feature: bookmarks,
  copy-to-clipboard, popovers, modals, a lightbox - compiled down to
  **6.6 KB gzipped for the whole site**;
- **delegated events** - one listener per feature, not one per element;
- the lightbox uses native `scroll-snap`; the "gif" animations are plain
  `<video autoplay muted loop playsinline>` the browser plays itself;
- Astro's component model means **what renders is what ships** - the HTML
  leaves the build byte-for-byte identical to what the browser paints.

## Project docs

The project documents itself - by the same scheme its article on agent
architecture describes:

| Doc                | What's inside                                                                    |
| ------------------ | -------------------------------------------------------------------------------- |
| [`AGENT.md`](AGENT.md) | Entry point for AI agents: document map + hard rules (slugs, media, budget)  |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Full documentation (in Russian): layers, data flows, media pipeline, caching, admin mode |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design system: palette, cards, brand code theme, article animations (FontTable as the reference) |
| [`BACKLOG.md`](BACKLOG.md) | Architecture tasks: current state and what's planned                      |
| [`DEPLOY.md`](DEPLOY.md) | Deployment                                                                 |

## Internal architecture

One codebase, five high-level layers, each with a single responsibility
(the full 9-layer map with data flows lives in
[`ARCHITECTURE.md`](ARCHITECTURE.md)):

| Layer             | What lives there                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/`        | Pure functions: formatting, share links, nav, date/reading-time, i18n dictionary                                                 |
| `src/scripts/`    | Client feature modules - bookmarks, overlay close-signals, clipboard, live counters - each one isolated, no shared mutable state |
| `src/components/` | Astro components; server-rendered, they emit HTML and never ship                                                                 |
| `src/layouts/`    | `Base` (head, SEO, fonts, caching contract) and `TextPage` wrappers                                                              |
| `src/pages/`      | Routes, content collections, RSS, OG-card templates                                                                              |

**Data flow:** content collections are validated by zod at build time and
become typed records; components consume only typed data; the only things
that cross the client boundary are the finished HTML and the `scripts/`
modules. State is deliberately minimal: URL is the routing state,
`localStorage` is the bookmarks store, and there is no client state shared
between features - that is what keeps the vanilla layer maintainable.

## Trade-offs (yes, they exist)

Honest engineering: every decision has a price, and the price is accepted
_on purpose_.

- **This project stays deliberately small.** Twithor was designed as a
  compact, static, content-first blog - and that is what it will remain.
  Features that would bloat it (live comments, editors, dashboards,
  client-heavy anything) are not on the roadmap; "growth" here means more
  and better content, not more product surface. Every architecture
  decision above is optimized for a site that fits in a reader's first
  round-trip - and refuses to grow out of that budget.
- **Vanilla TypeScript instead of a framework.** The interactive layer is
  ~11 KB of source with one module per feature, no shared mutable state,
  delegated events, and zero dependencies to upgrade - and the i18n
  dictionary invariant is pinned by a test, so the hand-written layer
  cannot drift silently. The architecture already answers the "what if it
  grows" question: a feature that ever needs real client state becomes an
  Astro island - a framework loads only inside that island, and the rest
  of the site stays 0 KB. The escape hatch is designed in advance, not
  improvised under pressure.
- **Zero-runtime means zero client state.** Bookmarks are localStorage;
  anything genuinely dynamic would need an API. For a content site this
  trade-off is the whole point.
- **OG images ship at full quality (~160 KB).** Deliberate: crawlers fetch
  them, readers never do. A crisp share card beats a few hundred KB that
  never hit the page.
- **Hover-prefetch requests pages that may never be opened.** Each costs
  ~4 KB gzipped HTML, and repeat visits ride the immutable cache anyway.

The point: **speed here is not an accident - it is a set of accepted
trade-offs, each with a reason.**

![Twithor](docs/gif/trade-offs.webp)

## Instant navigation: prefetch

Every link on the site prefetches on **hover** (Astro `prefetchAll`).
The visitor's cursor lands on a link - and the next page's HTML is already
streaming into the cache before the click happens. Since the whole site is
static, this costs ~1 KB of configuration and makes navigation feel instant:
the click only paints, it doesn't wait for the network.

## Work at build time, not in the browser

Anything that _can_ happen at build time _does_ happen at build time:

- **Syntax highlighting** - Shiki bakes fully-styled, tokenized code into
  the HTML. Zero highlighter JS at runtime, zero flash of unstyled code.
- **Responsive images** - Astro Image transcodes every picture to WebP,
  sized exactly to its slot on the page, with `srcset` + `densities`
  variants for retina screens. A 147 KB original avatar ships as **0.3 KB**.
- **Content pipeline** - MDX posts validated by zod schemas; broken
  frontmatter fails the build, never the page.
- **Locale-parameterized build** - the build language is statically pinned
  via `vite.define`, so one codebase produces any locale with zero runtime
  branching; the second locale dictionary is type-checked against the
  first: a missing key is a _compile error_, not a broken button.
- **OG images** - a headless-Chromium pipeline (`npm run og`) screenshots
  real page templates at 1200x630, so share cards are WYSIWYG.
- **Build-time guards** - `check-media` and `check-og` run before every
  build and keep the asset set complete. Bad content never reaches
  production silently.

## The media pipeline

Animated GIFs/WebP encode every frame independently; H.264 stores only the
delta between frames. So every "heavy gif" is converted to mp4 with ffmpeg
and rendered as a looping muted video:

| Asset           | Before      | After                    |
| --------------- | ----------- | ------------------------ |
| Hero animation  | 567 KB webp | **108 KB mp4 (-81%)**    |
| 404 animation   | 874 KB webp | **144 KB mp4 (-83%)**    |
| Original avatar | 147 KB jpg  | **0.3 KB WebP at 116px** |

Cold load with two animations: **-1.2 MB**. Each video ships with a 7-15 KB
poster that paints instantly - never a gray box on mobile.
`fetchpriority="high"` on the LCP element, `lazy` everywhere else.

## Fonts and assets that don't cost anything

![Fonts: 4 variable files instead of 14](docs/png/fonts-variable.png)

- **Self-hosted variable fonts** - Inter & JetBrains Mono
  (@fontsource-variable): one file per family × subset carries **every
  weight**, so per-page font traffic dropped **171.9 → 118.3 KB on the
  article page (−31%)** and **156.8 → 67 KB on the home feed (−57%)**;
- no Google Fonts request, no third-party handshake, no render-blocking
  stylesheet from another origin;
- only **latin + cyrillic** subsets ship - greek/vietnamese/ext-variants
  never reach the build (14 files → 4);
- WOFF2 files are `preload`-ed - **2 files instead of 4**: first-screen
  text (400) and titles (700-800) live in the same two variable files, so
  text renders without a FOUT jump;
- the logo is preloaded with a `srcset` matching the header - no flash on
  page transitions;
- the favicon is an **inline SVG data-URI**: zero requests.

## Caching and delivery

Deployed on **Vercel**, so the edge CDN comes out of the box: every page is
served from the nearest edge location, static and pre-rendered. The cache
strategy is deliberate, in `vercel.json`:

| Content                                        | Cache-Control                 | Why                                                                                                   |
| ---------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| `/_astro/*` (hashed JS, CSS, WebP, WOFF2, mp4) | `max-age=31536000, immutable` | Filenames contain a content hash - change the file, the URL changes, caches never need to re-validate |
| HTML, RSS, sitemap                             | `max-age=0, must-revalidate`  | Readers see new posts the second a deploy lands                                                       |

Repeat visits after the first one download **almost nothing** - the entire
asset set is already in the browser cache, valid for a year.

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
  and the content.

Lighthouse on the live site: **SEO 100**.

![SEO](docs/png/seo.png)

## Testing

The test suite protects the two things this site actually lives on: the
pure build-time logic and the handful of client interactions.

**Unit - vitest, 25 tests** over the `lib/` layer:

- follower/post formatting and plural forms (`format.ts`);
- share-link construction and URL encoding (`share.ts`);
- reading-time and date logic, including the code-fence rules (`feed.ts`);
- **the i18n invariant**: both locale dictionaries must keep exactly the
  same key set - a drifted dictionary fails the test before it fails a
  button;
- the GitHub fetcher's contract: a non-numeric or broken API response
  degrades to `null`, never a throw (`github.ts`).

**E2E - Playwright smoke on the production build** (not the dev server),
in two projections - desktop and mobile:

- home feed renders; "show more" reveals hidden posts;
- a post opens from the feed with title and back link;
- the bookmark roundtrip: feed -> `localStorage` -> bookmarks page;
- the share popover opens and closes with Escape;
- the mobile burger menu opens and closes with Escape.

```sh
npm run test:unit   # vitest, seconds
npm run build && npm run test:e2e   # playwright against the built site
```

![Testing](docs/png/testing.png)

## CI/CD

GitHub Actions runs three independent gates on every push and PR
(`.github/workflows/ci.yml`); a new push cancels the stale run
(`cancel-in-progress`):

| Gate            | Checks                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Type check**  | `astro check` over all 61 files - components, inline scripts, content schemas; 0 errors or the run is red                                             |
| **Unit tests**  | vitest suite, including the i18n-dictionary invariant                                                                                                 |
| **Build + E2E** | production build with `check-media` / `check-og` guards, **client-JS size budget** (8 KB gzipped hard limit), then Playwright smoke on the built site |

The **size budget** is the gate that keeps the zero-runtime promise
enforceable: if a change quietly drags in a dependency, CI goes red with
the offending chunk named - growth has to be argued for, not slipped in.
Deploy is a separate workflow: CI never ships anything, it only decides
whether a change is allowed to ship.

![CI/CD](docs/png/quality.png)

## Failure modes and trust boundaries

What happens when things break - decided in code, not in hope:

- **Broken content fails the build, not the page.** zod schemas reject
  malformed frontmatter at build time; missing OG assets fail
  `check-media` / `check-og`; a locale entry without a pair is a loud
  warning on the build.
- **All untrusted content is escaped before it touches the DOM.** The
  bookmarks page renders data through an `esc()` boundary; the client
  manifest travels in a `<script type="application/json">` tag with `<`
  escaped, so injected markup cannot break out of the script tag.
- **External data is validated, never trusted.** The GitHub API response
  is type-checked at runtime (`typeof followers === 'number'`) and any
  failure degrades silently to the build-time value - the page never
  shows an error because a third-party API blinked.
- **Clipboard has a fallback path** for non-secure contexts (hidden
  textarea + `execCommand`), so copy-to-clipboard works on plain-HTTP
  origins and older mobile browsers too.
- **The trust boundary is one host.** No analytics, no fonts CDN, no
  widget iframes - the only external call the browser ever makes is the
  GitHub API for a follower count.

## The stack

| Layer             | Choice                                 | Why                                             |
| ----------------- | -------------------------------------- | ----------------------------------------------- |
| Framework         | **Astro 5**                            | Static-first, zero runtime, perfect HTML        |
| Content           | **MDX + zod**                          | Typed content collections, fail at build        |
| Interactivity     | **Vanilla TypeScript**                 | ~11 KB of source instead of ~66 KB of framework |
| Testing           | **Vitest + Playwright**                | Unit layer + E2E on the production build        |
| Code highlighting | **Shiki**                              | Build-time, pixel-perfect, zero runtime         |
| Fonts             | **Fontsource Variable (Inter, JetBrains Mono)** | Self-hosted, preloaded - one file per family × subset carries every weight
| Media             | **sharp + ffmpeg**                     | WebP everywhere, gif-to-mp4 conversions         |
| Social images     | **Puppeteer pipeline**                 | WYSIWYG OG cards at build                       |
| Hosting           | **Vercel**                             | Edge CDN + smart caching out of the box         |

## The whole machine

All of it, in one picture - every layer of the project, from the article
file to the reader's screen:

![The whole machine](docs/png/whole-machine.png)

---

**PS** - want to see the **first version of Twithor**, the one I made
**8 years ago** :D ? → [github.com/IlyaAgarishev/twithor-old](https://github.com/IlyaAgarishev/twithor-old)
