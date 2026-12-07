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

![Twithor in one card](docs/architecture-simple.png)

How the pipeline is arranged, stage by stage — the build compiles *everything*
(HTML, CSS, images, code highlighting, social cards), the edge serves finished
pages, and there is no expensive step anywhere on the hot path:

![Twithor architecture: zero-runtime pipeline](docs/architecture.png)

Source files for both diagrams: `docs/architecture-simple.html` and
`docs/architecture.html`.

## The numbers

| Metric | Value |
| --- | --- |
| Client JS for the **entire site** (all pages combined) | **12.3 KB raw / 6.6 KB gzipped** |
| Client JS a visitor actually downloads per page | **~3 KB gzipped** |
| Framework runtime shipped to the client | **0 bytes** |
| Hydrated components | **0** |
| HTML per page | **~10 KB raw / ~4 KB gzipped** |
| CSS (one hashed file, cached for a year) | **63.5 KB raw / 22.2 KB gzipped** |
| Cold-load payload saved by the media pipeline | **−1.2 MB** |
| Runtime dependencies in the browser | **0** |

## Zero-JavaScript architecture

The single biggest performance decision: **there is no client framework.**
React used to be in this project and was cut — it dragged ~66 KB gzipped
(React + react-dom) onto every page for one "contact the author" button.
Today all interactivity — bookmarks, copy-to-clipboard, popovers, modals,
a lightbox slider — is hand-written TypeScript (~7 KB source) on
**delegated events**: one listener per feature, not one per element. The
lightbox uses native `scroll-snap`; the "gif" animations are plain
`<video autoplay muted loop playsinline>` — the browser plays them itself.

Astro's component model means **what renders is what ships** — the HTML
leaves the build server byte-for-byte identical to what the browser paints.
There is nothing to "rehydrate", so the page is interactive when its HTML
arrives: time-to-interactive ≈ time-to-first-byte.

## Instant navigation: prefetch

Every link on the site prefetches on **hover** (Astro `prefetchAll`).
The visitor's cursor lands on a link — and the next page's HTML is already
streaming into the cache before the click happens. Since the whole site is
static, this costs ~1 KB of configuration and makes navigation feel
instant: the click only paints, it doesn't wait for the network.

## Work at build time, not in the browser

Anything that *can* happen at build time *does* happen at build time:

- **Syntax highlighting** — Shiki bakes fully-styled, tokenized code into
  the HTML. Zero highlighter JS at runtime, zero flash of unstyled code.
- **Responsive images** — Astro Image transcodes every picture to WebP,
  sized exactly to its slot on the page, with `srcset` + `densities`
  variants for retina screens. A 147 KB original avatar ships as
  **0.3 KB** at 116px.
- **Content pipeline** — MDX posts validated by zod schemas
  (`content.config.ts`); broken frontmatter fails the build, never the page.
- **Type-safe i18n** — the build language is statically pinned via
  `vite.define`, and the second locale dictionary is type-checked against
  the first: a missing key is a *compile error*, not a broken button in
  production.
- **OG images** — a headless-Chromium pipeline (`npm run og`) screenshots
  real page templates at 1200×630, so share cards are WYSIWYG.
- **Build-time guards** — `check-media` warns if an unoptimized animation
  is over 200 KB and has no video twin; `check-og` keeps the social-image
  set complete. Bad content never reaches production silently.

## The media pipeline

Animated GIFs/WebP encode every frame independently; H.264 stores only the
delta between frames. So every "heavy gif" is converted to mp4 with ffmpeg
(`npm run video`) and rendered as a looping muted video:

| Asset | Before | After |
| --- | --- | --- |
| Hero animation | 567 KB webp | **108 KB mp4 (−81%)** |
| 404 animation | 874 KB webp | **144 KB mp4 (−83%)** |

Cold load with two animations: **−1.2 MB**. Each video ships with a 7–15 KB
poster that paints instantly, so there is never a gray box on mobile.
`fetchpriority="high"` on above-the-fold media, `lazy` everywhere else —
the LCP element always wins the network race.

## Fonts and assets that don't cost anything

- **Self-hosted** Inter & JetBrains Mono (Fontsource): no Google Fonts
  request, no third-party handshake, no render-blocking stylesheet from
  another origin. WOFF2 files are `preload`-ed, so text renders without a
  FOUT jump.
- The logo is preloaded with a `srcset` matching the header — no flash on
  page transitions.
- The favicon is an **inline SVG data-URI**: zero requests.

## Caching and delivery

Deployed on **Vercel**, so the edge CDN comes out of the box: every page is
served from the nearest edge location, static and pre-rendered.

The cache strategy is deliberate, in `vercel.json`:

| Content | Cache-Control | Why |
| --- | --- | --- |
| `/_astro/*` (hashed JS, CSS, WebP, WOFF2, mp4) | `max-age=31536000, immutable` | Filenames contain a content hash → change the file, the URL changes → caches never need to re-validate. A year of free, correct caching. |
| HTML, RSS, sitemap | `max-age=0, must-revalidate` | Readers see new posts the second a deploy lands. |

Repeat visits after the first one download **almost nothing** — the entire
asset set is already in the browser cache, valid for a year.

## SEO: fully covered, statically

Every page ships a complete, correct head — rendered at build time,
crawlable by anything:

- `canonical` on every page;
- Open Graph + Twitter Card (`summary_large_image`) with per-post
  generated images;
- **JSON-LD**: `WebSite` on every page, `BlogPosting` with
  `datePublished` on articles;
- generated `sitemap.xml`, `robots.txt`, full-text **RSS**;
- semantic HTML (`article`, `nav`, `time`), a screen-reader-only `h1`,
  `lang` attribute, light `theme-color`, zero cookie banners, zero
  consent walls — nothing between the crawler and the content;
- every response is pre-rendered: crawlers get the full HTML on the first
  byte, no CSR race, no "waiting for JavaScript to render the page".

## The stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Astro 5** | Static-first, zero runtime, perfect HTML |
| Content | **MDX + zod** | Typed content collections, fail at build |
| Interactivity | **Vanilla TypeScript** | ~7 KB instead of ~66 KB of framework |
| Code highlighting | **Shiki** | Build-time, pixel-perfect, zero runtime |
| Fonts | **Fontsource (Inter, JetBrains Mono)** | Self-hosted, preloaded |
| Media | **sharp + ffmpeg** | WebP everywhere, gif→mp4 conversions |
| Social images | **Puppeteer pipeline** | WYSIWYG OG cards at build |
| Hosting | **Vercel** | Edge CDN + smart caching out of the box |

## TL;DR

> No framework. No hydration. No runtime JS to speak of (3 KB gzipped).
> Everything computed at build time. Media pre-compressed by a pipeline.
> Cache immutable for a year, content served from the edge.
> **The page is fast because there is almost nothing left to make it slow.**
