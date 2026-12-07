/* The SEO brief's rules, checked against the built site (run after `bun run build`):
     bun run check
   Fails (exit 1) on the first broken rule of any page, so it can gate a deploy.
   With BASE_URL set (e.g. BASE_URL=https://heymoon.ai bun run check) it also checks a live
   deployment over HTTP: status codes, redirects and the UAE rule (via the x-country header
   only works locally; on CloudFront test the UAE rule from a UAE IP or VPN). */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { LANGUAGES, pages, pathOf, SITE_URL, urlOf } from "../src/pages";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const problems: string[] = [];
const fail = (msg: string) => problems.push(msg);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const fileOf = (p: string) => path.join(dist, p === "/" ? "index.html" : `${p.slice(1)}/index.html`);
const attr = (html: string, re: RegExp) => html.match(re)?.[1];

/* ---------- the registry ---------- */

const titles = new Set<string>();
const descriptions = new Set<string>();
for (const page of pages) {
  if (page.slug && !SLUG.test(page.slug)) fail(`slug "${page.slug}": lowercase Latin letters, digits, hyphens, "/" between folders`);
  if (page.slug && /(19|20)\d\d/.test(page.slug)) fail(`slug "${page.slug}": no years in slugs`);
  for (const language of LANGUAGES) {
    const t = page.title[language];
    const d = page.description[language];
    if ([...t].length > 60) fail(`${pathOf(page, language)}: title is ${[...t].length} characters (60 max)`);
    if ([...d].length > 155) fail(`${pathOf(page, language)}: description is ${[...d].length} characters (155 max)`);
    if (titles.has(t)) fail(`${pathOf(page, language)}: title is not unique`);
    if (descriptions.has(d)) fail(`${pathOf(page, language)}: description is not unique`);
    titles.add(t);
    descriptions.add(d);
  }
}

/* ---------- the built pages ---------- */

const sitemap = existsSync(path.join(dist, "sitemap.xml")) ? readFileSync(path.join(dist, "sitemap.xml"), "utf8") : "";
if (!sitemap) fail("dist/sitemap.xml is missing: run bun run build first");
if (/\/lp\/|\/dashboard/i.test(sitemap)) fail("sitemap.xml lists a landing page or the dashboard");

for (const page of pages) {
  for (const language of LANGUAGES) {
    const p = pathOf(page, language);
    const file = fileOf(p);
    if (!existsSync(file)) {
      fail(`${p}: ${path.relative(root, file)} was not built`);
      continue;
    }
    const html = readFileSync(file, "utf8");
    const dir = language === "ar" ? "rtl" : "ltr";
    if (!html.includes(`<html lang="${language}" dir="${dir}">`)) fail(`${p}: <html> must carry lang="${language}" dir="${dir}"`);
    if (!/<h1[\s>]/.test(html)) fail(`${p}: no <h1> in the server HTML`);
    const body = html.split("<body>")[1] ?? "";
    const text = body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
    if (text.replace(/\s+/g, " ").trim().length < 1000) fail(`${p}: the server HTML has almost no text`);
    if (attr(html, /<link rel="canonical" href="([^"]+)"/) !== urlOf(page, language)) fail(`${p}: canonical must be ${urlOf(page, language)}`);
    for (const l of LANGUAGES) {
      if (!html.includes(`<link rel="alternate" hreflang="${l}" href="${urlOf(page, l)}" />`)) fail(`${p}: hreflang ${l} missing`);
    }
    if (!html.includes(`<link rel="alternate" hreflang="x-default" href="${urlOf(page, "ar")}" />`)) fail(`${p}: hreflang x-default must point to the Arabic page`);
    for (const og of ["og:title", "og:description", "og:url", "og:locale"]) {
      if (!html.includes(`property="${og}"`)) fail(`${p}: ${og} missing`);
    }
    if (attr(html, /property="og:url" content="([^"]+)"/) !== urlOf(page, language)) fail(`${p}: og:url must be the canonical`);
    const ld = attr(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    try {
      const graph = (JSON.parse(ld ?? "") as { "@graph": { "@type": string }[] })["@graph"].map((n) => n["@type"]);
      for (const type of ["Organization", "WebSite", "WebPage"]) if (!graph.includes(type)) fail(`${p}: JSON-LD has no ${type}`);
    } catch {
      fail(`${p}: JSON-LD missing or invalid`);
    }
    if (!sitemap.includes(`<loc>${urlOf(page, language)}</loc>`)) fail(`${p}: not in sitemap.xml`);
    if (/<a [^>]*href="[^"]*"[^>]*>/.test(html) === false) fail(`${p}: no crawlable links`);
    if (/\.map"/.test(html) || /sourceMappingURL/.test(html)) fail(`${p}: links a source map`);
  }
}

const robots = existsSync(path.join(dist, "robots.txt")) ? readFileSync(path.join(dist, "robots.txt"), "utf8") : "";
for (const bot of ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
  if (!robots.includes(`User-agent: ${bot}`)) fail(`robots.txt does not name ${bot}`);
}
if (!robots.includes("Disallow: /api/") || !robots.includes("Disallow: /dashboard/")) fail("robots.txt must disallow /api/ and /dashboard/");
if (/Disallow: \/lp/.test(robots)) fail("robots.txt must not block /lp (crawlers have to see its noindex)");
if (!robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`)) fail("robots.txt has no Sitemap line");
if (!existsSync(path.join(dist, "llms.txt"))) fail("dist/llms.txt is missing");
if (!existsSync(path.join(dist, "404.html"))) fail("dist/404.html is missing");

/* The edge function serves exactly the pages that were built. */
const edge = readFileSync(path.join(root, "edge/viewer-request.js"), "utf8");
const listed = JSON.parse(attr(edge, /^var PAGES = (.*); \/\/ @generated$/m) ?? "[]") as string[];
const built = pages.flatMap((page) => LANGUAGES.map((l) => pathOf(page, l)));
if (JSON.stringify(listed) !== JSON.stringify(built)) fail("edge/viewer-request.js PAGES is out of date: run bun run build");

/* ---------- a deployment, over HTTP ---------- */

const base = process.env.BASE_URL?.replace(/\/$/, "");
if (base) {
  const head = (p: string, headers: Record<string, string> = {}) =>
    fetch(base + p, { redirect: "manual", headers });
  const expect = async (p: string, status: number, location?: string, headers?: Record<string, string>) => {
    const r = await head(p, headers);
    const loc = r.headers.get("location")?.replace(base, "") ?? undefined;
    if (r.status !== status || (location !== undefined && loc !== location)) {
      fail(`${base}${p}: expected ${status}${location ? ` → ${location}` : ""}, got ${r.status}${loc ? ` → ${loc}` : ""}`);
    }
  };
  await expect("/", 200);
  await expect("/en", 200);
  await expect("/ar", 301, "/");
  await expect("/ar/", 301, "/");
  await expect("/ar/pricing/", 301, "/ar/pricing");
  await expect("/en/", 301, "/en");
  await expect("/not-a-page", 404);
  await expect("/llms.txt", 200);
  if (base.includes("localhost")) {
    await expect("/?utm_source=test", 302, "/en?utm_source=test", { "x-country": "AE" });
    await expect("/?utm_source=test", 200, undefined, { "x-country": "AE", cookie: "hm_lang=ar" });
    await expect("/?utm_source=test", 200, undefined, { "x-country": "SA" });
    await expect("/en?utm_source=test", 200, undefined, { "x-country": "AE" });
  }
  const llms = await head("/llms.txt");
  if (!llms.headers.get("content-type")?.startsWith("text/plain")) fail(`${base}/llms.txt is not text/plain`);
  const asset = (await (await head("/")).text()).match(/\/assets\/[^"]+\.js/)?.[0];
  if (asset && !(await head(asset)).headers.get("cache-control")?.includes("immutable")) fail(`${base}${asset}: not cached as immutable`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`✓ ${pages.length * LANGUAGES.length} pages pass the SEO brief's checks${base ? ` (and ${base})` : ""}`);
