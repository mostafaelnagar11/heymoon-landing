/* Turns the client build (dist/) into static pages, one per page and language, each with the whole
   page already in its HTML and its own head (the SEO brief, tasks 1, 2, 4, 6, 8, 9 and 11).

   Run by `bun run build` after both Vite builds:
     dist/index.html, dist/en/index.html  the landing in Arabic and English
     dist/404.html                         the not-found page (no JavaScript)
     dist/sitemap.xml, robots.txt, llms.txt
   Source maps are moved out of dist/ to sourcemaps/, so they are never uploaded with the site. */
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

type Language = "ar" | "en";
interface Page {
  slug: string;
  title: Record<Language, string>;
  description: Record<Language, string>;
  updated: string;
  crumb: Record<Language, string>;
}
interface ServerEntry {
  renderPage(slug: string, language: Language): Promise<string>;
  renderNotFound(): string;
  pages: readonly Page[];
  pathOf(page: Page, language: Language): string;
  urlOf(page: Page, language: Language): string;
  LANGUAGES: readonly Language[];
  SITE_URL: string;
}

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const server = (await import(path.join(root, ".ssr/entry-server.js"))) as ServerEntry;
const { pages, pathOf, urlOf, LANGUAGES, SITE_URL } = server;

const template = readFileSync(path.join(dist, "index.html"), "utf8");
const manifest = JSON.parse(readFileSync(path.join(dist, ".vite/manifest.json"), "utf8")) as Record<
  string,
  { file: string; css?: string[]; assets?: string[] }
>;

/* Google Tag Manager, only when the build sets VITE_GTM_ID (production: GTM-TTGL3Q2V). */
const GTM_ID = process.env.VITE_GTM_ID;
if (GTM_ID && !/^GTM-[A-Z0-9]+$/.test(GTM_ID)) throw new Error(`VITE_GTM_ID: bad id ${GTM_ID}`);

const OG_LOCALE: Record<Language, string> = { ar: "ar_SA", en: "en_US" };
const LOGO = `${SITE_URL}/icon-512.png`;

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** JSON for a <script> block: no "</script>" can close it early. */
const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/* ---------- head pieces ---------- */

/** Preload the Latin Geist face the hero's text uses, so the first paint has it. */
function fontPreloads(): string {
  const fonts = new Set<string>();
  for (const entry of Object.values(manifest)) {
    for (const asset of entry.assets ?? []) {
      if (/Geist-Variable[-.].*\.woff2$|Sora-SemiBold-HeyMoon[-.].*\.woff2$/.test(asset)) fonts.add(asset);
    }
  }
  return [...fonts]
    .map((f) => `<link rel="preload" href="${process.env.BASE || "/"}${f}" as="font" type="font/woff2" crossorigin />`)
    .join("\n    ");
}

/** The landing is laid out left to right in both languages (src/site/Landing.tsx). The HTML says
 *  dir="rtl" for Arabic, as it should for crawlers and assistive tech reading the source; this sets
 *  the document to ltr before the first paint, as the landing's own layout effect does once it runs,
 *  so the page never paints mirrored and then flips. */
const LTR_BEFORE_PAINT = `<script>document.documentElement.dir="ltr"</script>`;

/** GTM after the first interaction or once the page is idle, never during the load
 *  (the SEO brief, task 11: "pixels through GTM after interaction or idle"). */
function gtmLoader(): string {
  if (!GTM_ID) return "";
  return `<script>(function(w,d,id){w.dataLayer=w.dataLayer||[];var done=0,ev=["pointerdown","keydown","touchstart","scroll"];function load(){if(done)return;done=1;ev.forEach(function(e){w.removeEventListener(e,load,{passive:true})});w.dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});var s=d.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtm.js?id="+id;d.head.appendChild(s)}ev.forEach(function(e){w.addEventListener(e,load,{once:true,passive:true})});w.addEventListener("load",function(){(w.requestIdleCallback||function(f){setTimeout(f,1)})(function(){setTimeout(load,3500)},{timeout:5000})})})(window,document,${JSON.stringify(GTM_ID)})</script>`;
}

function structuredData(page: Page, language: Language): string {
  const organization = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "HeyMoon",
    alternateName: ["HeyMoon.AI", "هاي مون"],
    url: `${SITE_URL}/`,
    logo: { "@type": "ImageObject", url: LOGO, width: 512, height: 512 },
    // sameAs (the social profiles) is added here once marketing confirms the URLs (README.md).
  };
  const website = {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: "HeyMoon.AI",
    alternateName: "هاي مون",
    inLanguage: ["ar", "en"],
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
  const home = pages[0];
  const crumbs = [home, ...(page.slug ? [page] : [])].map((p, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: p.crumb[language],
    item: urlOf(p, language),
  }));
  const webpage = {
    "@type": "WebPage",
    "@id": `${urlOf(page, language)}#webpage`,
    url: urlOf(page, language),
    name: page.title[language],
    description: page.description[language],
    inLanguage: language,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: crumbs },
  };
  return jsonLd({ "@context": "https://schema.org", "@graph": [organization, website, webpage] });
}

function seoHead(page: Page, language: Language): string {
  const url = urlOf(page, language);
  const title = escape(page.title[language]);
  const description = escape(page.description[language]);
  const other: Language = language === "ar" ? "en" : "ar";
  return [
    LTR_BEFORE_PAINT,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large" />`,
    `<link rel="canonical" href="${url}" />`,
    ...LANGUAGES.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlOf(page, l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${urlOf(page, "ar")}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="HeyMoon.AI" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[language]}" />`,
    `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`,
    `<meta property="og:image" content="${SITE_URL}/og-image.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="HeyMoon.AI" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${SITE_URL}/og-image.png" />`,
    fontPreloads(),
    structuredData(page, language),
    gtmLoader(),
  ]
    .filter(Boolean)
    .join("\n    ");
}

/* ---------- critical CSS ---------- */

/** The page's main stylesheet goes inline in the head (the SEO brief, task 11: no render-blocking
 *  CSS request). The sections below the fold bring their own small CSS with their chunks. */
function inlineCss(html: string): string {
  return html.replace(/<link rel="stylesheet" crossorigin href="\/(assets\/[^"]+\.css)">/g, (_, file) => {
    const css = readFileSync(path.join(dist, file), "utf8");
    return `<style>${css}</style>`;
  });
}

/* ---------- pages ---------- */

function htmlTag(language: Language) {
  return `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`;
}

function write(file: string, body: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
}

const fileOf = (urlPath: string) =>
  urlPath === "/" ? path.join(dist, "index.html") : path.join(dist, urlPath.slice(1), "index.html");

for (const page of pages) {
  for (const language of LANGUAGES) {
    const app = await server.renderPage(page.slug, language);
    let html = template
      .replace(/<html[^>]*>/, htmlTag(language))
      .replace(/<title>[^<]*<\/title>/, `<title>${escape(page.title[language])}</title>`)
      .replace("<!--seo-head-->", seoHead(page, language))
      .replace("<!--app-->", app);
    html = inlineCss(html);
    write(fileOf(pathOf(page, language)), html);
    console.log(`  ${pathOf(page, language).padEnd(12)} ${(html.length / 1024).toFixed(0)} KB`);
  }
}

/* The 404: both languages on one page, noindex, no JavaScript. */
{
  const html = inlineCss(
    template
      .replace(/<html[^>]*>/, `<html lang="ar" dir="rtl">`)
      .replace(/<title>[^<]*<\/title>/, "<title>الصفحة غير موجودة · Page not found | HeyMoon.AI</title>")
      .replace("<!--seo-head-->", `<meta name="robots" content="noindex" />`)
      .replace(/<script type="module"[^>]*><\/script>\s*/g, "")
      .replace(/<link rel="modulepreload"[^>]*>\s*/g, "")
      .replace("<!--app-->", server.renderNotFound()),
  );
  write(path.join(dist, "404.html"), html);
  console.log(`  404.html`);
}

/* ---------- sitemap, robots.txt, llms.txt ---------- */

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages
  .flatMap((page) =>
    LANGUAGES.map(
      (language) => `  <url>
    <loc>${urlOf(page, language)}</loc>
    <lastmod>${page.updated}</lastmod>
${LANGUAGES.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${urlOf(page, l)}" />`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${urlOf(page, "ar")}" />
  </url>`,
    ),
  )
  .join("\n")}
</urlset>
`;
write(path.join(dist, "sitemap.xml"), sitemap);

/* The landing pages (/lp/...) and the dashboard stay crawlable so crawlers can read their noindex;
   only the API and the signed-in dashboard pages are off limits (the SEO brief, tasks 6 and 9). */
const AGENTS = ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];
const rules = "Allow: /\nDisallow: /api/\nDisallow: /dashboard/";
const robots = `${AGENTS.map((a) => `User-agent: ${a}\n${rules}`).join("\n\n")}

User-agent: *
${rules}

Sitemap: ${SITE_URL}/sitemap.xml
`;
write(path.join(dist, "robots.txt"), robots);

write(path.join(dist, "llms.txt"), readFileSync(path.join(root, "llms.txt"), "utf8"));

/* ---------- the edge function's page list ---------- */

{
  const file = path.join(root, "edge/viewer-request.js");
  const list = pages.flatMap((page) => LANGUAGES.map((language) => pathOf(page, language)));
  const before = readFileSync(file, "utf8");
  const after = before.replace(/^var PAGES = .*; \/\/ @generated$/m, `var PAGES = ${JSON.stringify(list)}; // @generated`);
  if (after === before && !before.includes(`var PAGES = ${JSON.stringify(list)};`)) {
    throw new Error("edge/viewer-request.js: the @generated PAGES line is missing");
  }
  writeFileSync(file, after);
}

/* ---------- source maps out of the upload ---------- */

const maps = path.join(root, "sourcemaps");
rmSync(maps, { recursive: true, force: true });
mkdirSync(maps, { recursive: true });
(function move(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) move(full);
    else if (name.endsWith(".map")) renameSync(full, path.join(maps, name));
  }
})(dist);
rmSync(path.join(dist, ".vite"), { recursive: true, force: true });

console.log("  sitemap.xml, robots.txt, llms.txt; source maps in sourcemaps/");
