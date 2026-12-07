/* Every public page, in both languages: the one place that knows the URLs, the titles and the
   descriptions. The prerender (scripts/prerender.tsx) writes one HTML file per entry and per
   language, and the sitemap, hreflang and canonical tags all come from here.

   URL rules (the SEO brief, task 2 and "URL and slug rules"): Arabic is the default and lives at /
   and /ar/<slug>; English lives at /en and /en/<slug>. The slug is the same in both languages:
   lowercase Latin letters, digits and hyphens, a folder per page type (integrations/salla), never
   a trailing slash. Titles stay within 60 characters, descriptions within 155
   (checked by scripts/check-seo.ts). */

export type Language = "ar" | "en";

export const SITE_URL = "https://heymoon.ai";
export const LANGUAGES: readonly Language[] = ["ar", "en"];
export const DEFAULT_LANGUAGE: Language = "ar";

export interface Page {
  /** "" for the home page, otherwise the slug shared by both languages. */
  slug: string; // e.g. "pricing", "integrations/salla"; checked by scripts/check-seo.ts
  title: Record<Language, string>;
  description: Record<Language, string>;
  /** Changed by hand when the page's content changes; the sitemap's lastmod. */
  updated: string;
  /** Breadcrumb label (the home page has no breadcrumb beyond itself). */
  crumb: Record<Language, string>;
}

export const pages: readonly Page[] = [
  {
    slug: "",
    title: {
      ar: "هاي مون | ذكاء اصطناعي وكيلي للتسويق عبر المؤثرين",
      en: "HeyMoon.AI | Agentic AI Influencer Marketing, KSA & UAE",
    },
    description: {
      ar: "الصق رابط متجرك. يبني HeyMoon حملة صنّاع محتوى كاملة حول ما تبيعه، ويضمن المبيعات. للتجارة الإلكترونية في السعودية والإمارات.",
      en: "Paste your store link. HeyMoon builds a complete creator campaign around what you sell, and guarantees the sales. For ecommerce in Saudi Arabia & UAE.",
    },
    updated: "2026-12-07",
    crumb: { ar: "الرئيسية", en: "Home" },
  },
];

/** The URL path of a page in a language: "/" and "/en" for home, "/ar/<slug>" and "/en/<slug>". */
export function pathOf(page: Page, language: Language): string {
  if (!page.slug) return language === "ar" ? "/" : "/en";
  return `/${language}/${page.slug}`;
}

export const urlOf = (page: Page, language: Language) =>
  SITE_URL + (pathOf(page, language) === "/" ? "/" : pathOf(page, language));

/** The language a path is in: /en and /en/... are English; /, /ar/... (and anything else) Arabic. */
export function languageOf(pathname: string): Language {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "ar";
}

/** The page a path points at, or undefined (a 404). */
export function pageOf(pathname: string): Page | undefined {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const language = languageOf(clean);
  return pages.find((p) => pathOf(p, language) === clean);
}

export const homeOf = (language: Language) => pathOf(pages[0], language);

/** The same page in the other language; the home page of that language when the path is unknown
 *  (or when there is no path yet, during the server render). */
export function alternateOf(pathname: string | undefined, language: Language): string {
  const page = pathname ? pageOf(pathname) : undefined;
  return page ? pathOf(page, language) : homeOf(language);
}
