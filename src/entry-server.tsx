/* The server side of the prerender (scripts/prerender.tsx): renders a page to HTML, all of it,
   lazy sections included, so crawlers and the first paint get the whole page. */
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { prerender } from "react-dom/static";
import { initI18n } from "./kit/i18n";
import { NotFound } from "./NotFound";
import type { Language } from "./pages";
import { views } from "./views";

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  return await new Response(stream).text();
}

export async function renderPage(slug: string, language: Language): Promise<string> {
  const View = views[slug];
  if (!View) throw new Error(`src/views.tsx has no view for the page "${slug}"`);
  initI18n(language);
  const { prelude } = await prerender(
    <StrictMode>
      <View />
    </StrictMode>,
  );
  return readAll(prelude);
}

export function renderNotFound(): string {
  return renderToString(<NotFound />);
}

export { pages, pathOf, urlOf, LANGUAGES, SITE_URL } from "./pages";
