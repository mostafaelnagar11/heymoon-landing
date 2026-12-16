import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { initI18n } from "./kit/i18n";
import { withTracking } from "./kit/navigate";
import { languageOf, pageOf, stripBase } from "./pages";
import { views } from "./views";
import "./styles.css";

// The language is the URL's (src/pages.ts), so the browser renders exactly what the prerender did.
initI18n(languageOf(stripBase(window.location.pathname)));

/* Links into the app (the dashboard sign-in, the chat) carry this page's UTMs and click ids,
   so HubSpot sees where the brand came from (the SEO brief, task 12). The field's own
   hand-off does the same in kit/navigate.ts. */
document.addEventListener(
  "click",
  (event) => {
    const link = (event.target as Element | null)?.closest?.("a[href^='/dashboard'], a[href^='/results']");
    if (link instanceof HTMLAnchorElement) link.href = withTracking(link.getAttribute("href") ?? "");
  },
  { capture: true },
);

const root = document.getElementById("root") as HTMLElement;
const View = views[pageOf(stripBase(window.location.pathname))?.slug ?? ""] ?? views[""];
const app = (
  <StrictMode>
    <View />
  </StrictMode>
);
// The built pages arrive pre-rendered and are hydrated; `vite dev` serves an empty root.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
