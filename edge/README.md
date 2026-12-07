# Deploying heymoon.ai with the pre-rendered landing

This folder is the hand-off for the platform team. The landing is static files; four changes on the
heymoon.ai CloudFront distribution and its deploy turn them into the SEO brief's behaviour. Nothing
here is applied yet: the distribution lives in `infra-cloud-aws` (`Terraform/modules/cloudfront`,
catalog `platform/catalog/frontend/prod/heymoon-webapp.yaml`) and the upload in
`tool-github-actions` (`frontend-publish.yml` → `s3-deploy.yml`).

## 1. One upload: merge the landing into the app's build

The app (`moontech/services/service-heymoon/apps/web`) still owns `/dashboard`, `/results`, the
payment returns and the ad landing pages under `/lp`. Build both, then:

```sh
scripts/merge-into-app.sh ../moontech/services/service-heymoon/apps/web/dist
```

The app's shell becomes `app.html`; the landing's files land beside it. The existing `aws s3 sync`
of that folder then uploads everything, `--delete` included.

Remove `apps/web/public/sitemap.xml` and `robots.txt` from the app (they list LP6/LP7 only); the
landing's replace them.

## 2. Cache headers (brief, speed item 1)

Upload hashed files and HTML with different `Cache-Control`:

```sh
aws s3 sync dist "s3://$BUCKET" --delete \
  --exclude "*" --include "assets/*" \
  --cache-control "public, max-age=31536000, immutable"
aws s3 sync dist "s3://$BUCKET" --delete \
  --exclude "assets/*" \
  --cache-control "public, max-age=0, must-revalidate"
aws s3 cp "s3://$BUCKET/llms.txt" "s3://$BUCKET/llms.txt" \
  --metadata-directive REPLACE --content-type "text/plain; charset=utf-8" \
  --cache-control "public, max-age=3600"
```

Today `s3-deploy.yml` gives `index.html` `max-age=0` and everything else the bucket default.
Turn on **Compress objects automatically** on the default behaviour if it is off (the HTML is
about 250 KB raw, about 40 KB gzipped).

## 3. The CloudFront Function

`viewer-request.js` in this folder: create it as a CloudFront Function (runtime
`cloudfront-js-2.0`) and associate it with the **default behaviour (`*`)**, event type
**viewer request**. Not with `/api/*`. It handles:

| Request | Result |
|---|---|
| `/ar`, `/ar/` | 301 → `/` |
| any path with a trailing slash | 301 → the same path without it |
| `/creators`, `/index.html`, capitalised page paths | 301 → the page |
| `/dashboard…`, `/results…`, `/payment-success`, `/payment-failure`, `/lp/…` | the app (`/app.html`) |
| `/`, `/en`, (later `/ar/<slug>`, `/en/<slug>`) | the pre-rendered file |
| a page, from a UAE IP, first visit | 302 → its English twin, query string kept |
| anything else | passes to S3, which misses, so the 404 page |

`bun run build` rewrites its page list from `src/pages.ts`, so republish the function whenever a
page is added.

**UAE rule.** The function reads `CloudFront-Viewer-Country`. CloudFront only gives it to a function
when the behaviour's **origin request policy** includes that header: add it (or use the managed
policy `AllViewerAndCloudFrontHeaders-2022-06`). The cache key does not need it, because the function
runs before the cache. Without the header, nobody is redirected (the safe failure).

The redirect sets `hm_geo=1` and the language link sets `hm_lang`; either cookie stops the redirect
for a year. Crawlers are treated like everyone else (by IP), as the brief asks.

## 4. Real 404s (brief, task 5)

Change the distribution's custom error responses. Today 403 and 404 both map to `/index.html` with
status **200**, which makes every URL a soft 404. New mapping:

| S3 error | Response page | Response code |
|---|---|---|
| 403 | `/404.html` | 404 |
| 404 | `/404.html` | 404 |

The app's routes keep working: the function sends them to `/app.html` before S3 is asked.

## 5. Environment

- `VITE_GTM_ID=GTM-TTGL3Q2V` in the production build of this repo (stage: `GTM-WJL8NM93`). GTM now
  loads after the first interaction or when the page goes idle, not in the head. Marketing should
  check that the Meta, TikTok, Snap, OpenAI and Google Ads conversions still fire after the change.
- `VITE_API_URL` stays unset: the landing calls `/api/*` on its own origin, as today.
- `sourcemaps/` (outside `dist/`) holds the source maps. Upload them to the error tracker, never to
  the bucket.

## Checking a deployment

```sh
BASE_URL=https://heymoon.ai bun run check
```

It runs the brief's "Done means" checks over HTTP. Test the UAE rule from a UAE IP or VPN:
`/?utm_source=test` must give a 302 to `/en?utm_source=test`, once.
