# heymoon-landing

The heymoon.ai landing page on its own, pre-rendered to static HTML in Arabic and English. It
implements the marketing team's SEO brief ("HeyMoon SEO: Tech team brief", 6 Dec 2026).

- **Arabic** at `/` (and later `/ar/<slug>`), **English** at `/en` (and `/en/<slug>`).
- Every page ships its full text, head and structured data in the HTML: no JavaScript needed to read it.
- The page is the same landing as the live site (`moontech/services/service-heymoon/packages/landing`),
  hydrated in the browser with the same animations, field and hand-off to the app.

## Commands

```sh
bun install
bun run dev        # http://localhost:5180, client-only (no pre-render), /api proxied to BFF_DEV_URL (default localhost:3001)
bun run build      # dist/: the pre-rendered site; sourcemaps/: the source maps, kept out of dist/
bun run preview    # http://localhost:4173, dist/ served through the real edge function (edge/viewer-request.js)
bun run check      # the brief's rules against dist/; with BASE_URL=… also over HTTP
bun run typecheck
```

`bun run preview` options: `COUNTRY=AE` to browse as a UAE visitor, `MOCK_API=1` to answer
`/api/session` with a fake session so the field's hand-off can be tested without the backend.

## Layout

| Path | What it is |
|---|---|
| `src/pages.ts` | **Every public page**: slug, title and description in both languages, lastmod. Add pages here. |
| `src/site/` | The landing, as in the monorepo (`packages/landing/src/site`), with the fixes listed below |
| `src/locales/` | The landing's copy, `en.json` and `ar.json` |
| `src/kit/` | The few modules the landing used from the monorepo's internal packages (`@heymoon/web-kit`, `@moontech-org/tool-web-core`), under the same import names (see `vite.config.ts`) |
| `src/entry-server.tsx`, `scripts/prerender.tsx` | The pre-render: HTML per page and language, head tags, JSON-LD, sitemap, robots.txt, llms.txt |
| `src/main.tsx` | The browser entry: hydrates the pre-rendered page |
| `src/NotFound.tsx` | The 404 page (both languages, no JavaScript) |
| `edge/` | The CloudFront Function and the deploy hand-off for the platform team (`edge/README.md`) |
| `llms.txt` | The `/llms.txt` text, from the landing's own copy |

## The brief, task by task

| # | Task | Status |
|---|---|---|
| 1 | Server-side HTML | **Done.** Both pages are pre-rendered at build, every section included; no bot-only rendering. |
| 2 | Language in the URL | **Done.** `/` Arabic, `/en` English, `/ar/<slug>` and `/en/<slug>` for later pages; `/ar` and `/ar/` 301 to `/`; the switch is an `<a href>` to the same page; `lang="ar" dir="rtl"` / `lang="en" dir="ltr"` in the HTML. Needs the edge function (edge/README.md). |
| 3 | UAE → English | **Done in the edge function**: 302, by IP only, first visit only (cookie), query string kept, never from `/en`, only when an English twin exists. Needs the origin request policy change (edge/README.md). |
| 4 | Per-page head | **Done.** Title ≤ 60, description ≤ 155, self canonical, hreflang ar/en/x-default (Arabic root), og:title/description/url/locale, Twitter card. Enforced by `bun run check`. |
| 5 | Real status codes | **Done in the edge function + error mapping**: unknown URLs get `/404.html` with a 404; moved pages and trailing slashes get 301s. Needs the custom error response change (edge/README.md). |
| 6 | Sitemap at build | **Done.** Indexable pages only, both languages, hreflang alternates, lastmod; the LPs and the dashboard are out of it and not blocked in robots.txt. |
| 7 | Search Console and Bing | **Not done: needs account access.** Verify the domain (DNS TXT), submit `https://heymoon.ai/sitemap.xml`, give BN access. |
| 8 | JSON-LD | **Done, with two gaps.** Organization (HeyMoon, alternate names HeyMoon.AI and هاي مون, logo), WebSite, WebPage with BreadcrumbList on every page. Gaps: no `sameAs` (no social profile URLs were provided; add them in `scripts/prerender.tsx`), and no `parentOrganization` (see "Decisions" below). FAQPage and Article: no page has FAQs or is a guide yet. |
| 9 | robots.txt and llms.txt | **Done.** The seven crawlers named and allowed, `/api/` and `/dashboard/` disallowed, sitemap linked; `/llms.txt` served as text/plain. |
| 10 | Crawlable navigation | **Done.** Header, footer and language switch are `<a href>` links in the HTML. |
| 11 | Speed | **Mostly done**, see below. |
| 12 | CTA hand-off keeps UTMs and gclid | **Done.** The field and the links into the app carry `utm_*`, gclid, gbraid, wbraid, fbclid, ttclid, sccid, msclkid, li_fat_id and `hsa_*`; so does the language switch. |

### Speed (brief, "Speed: make PageSpeed all green")

Lighthouse 13.7 on the local build (`bun run preview`, gzip on), median of runs:

| | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|---|---|---|
| Mobile `/` | 98 | 100 | 100 | 100 | 0.8 s | 0.8 s | 100–130 ms | 0.05 | 2.0 s |
| Mobile `/en` | 98 | 100 | 100 | 100 | 0.9 s | 0.9 s | 160 ms | 0.05 | 1.9 s |
| Desktop `/`, `/en` | 100 | 100 | 100 | 100 | 0.2–0.3 s | 0.2–0.3 s | 0 ms | 0.03 | 0.5 s |

These are lab numbers from a local server; run PageSpeed on heymoon.ai once deployed. Real-user
Core Web Vitals take up to 28 days to move.

| Item | Status |
|---|---|
| 1. Cache lifetimes | Hashed files under `/assets/`; the immutable header is set at upload (edge/README.md). |
| 2. Render-blocking | The main stylesheet is inlined in the HTML; the self-hosted Geist font is preloaded, `font-display: swap`. Arabic uses the system Arabic face (as live); no Arabic web font is shipped. |
| 3. Unused JS, main thread | No dashboard or chat code (it is the app's); each section below the hero is its own chunk. Lighthouse still flags unused JS in the main chunk (React, motion, i18next). |
| 4. Third-party tags | GTM loads after the first interaction or at idle (set `VITE_GTM_ID`). Marketing to confirm conversions still fire. |
| 5. Non-composited animations | Passes in Lighthouse, but about 95 elements still transition colour, shadow or height (hover colours, the sample run's rows). Moving them to transform/opacity is design work, not done. |
| 6. TTFB | Pre-rendered HTML from the CDN. |
| 7. Legacy JavaScript | Built for ES2022, no polyfills. |
| 8. aria-hidden with focusable children | **Fixed.** Cause: the landing passed `inert=""`, a React 18 workaround that React 19 reads as `false`, so no hidden panel was ever inert. Live has one such button (the nav's Start); this build has none. |
| 9. Best practices | Hidden source maps (`sourcemaps/`); no console errors. The third-party cookie comes from the GTM tags, so it is now only set after interaction; marketing decides whether each tag stays. |

## Fixes to the landing itself

Changes from the monorepo's `packages/landing`, worth porting back:

- `lib/iso.ts`: `inertProp` passes `true`, not `""` (see speed item 8).
- `agents/AgentsBand.tsx`, `window/Artefact.tsx`: demo data was read once per module, so after a
  language switch (and in a pre-render of both languages) parts of the page stayed in the first language.
- `Landing.tsx`: the page no longer overwrites the SEO title after it loads.
- `lib/audience.tsx`: the brands link points to the page's own language home (`/` or `/en`).

## Decisions for the team

- **"parent MoonTech" is left out of the JSON-LD.** HeyMoon's brand rule is that no HeyMoon surface
  names MoonTech. To add it, put
  `parentOrganization: { "@type": "Organization", name: "MoonTech", url: "https://moontech.co" }`
  in the Organization in `scripts/prerender.tsx`.
- **The landing is laid out left to right in Arabic too** (as live). The HTML says `dir="rtl"` for
  Arabic as the brief asks; a one-line script sets the document to `ltr` before the first paint, as the
  landing already did after loading.
- **Terms link** goes to `moontech.co/termsconditions` (as live). The brief notes there are no
  trust pages (about, privacy, terms, contact) on heymoon.ai; add them to `src/pages.ts` once the copy exists.
- Titles and descriptions are in `src/pages.ts`; marketing may want to edit them.

## Adding a page

1. Add it to `src/pages.ts` (slug per the brief's slug rules, titles and descriptions in both languages).
2. Map its slug to a component in `src/views.tsx` (the build fails if one is missing).
3. `bun run build && bun run check`, then republish `edge/viewer-request.js` (its page list is rewritten by the build).
