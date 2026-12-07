/* The landing as one component, shared by the browser (main.tsx) and the prerender
   (entry-server.tsx). The visit report replaces the monorepo's router-level VisitReporter. */
import { reportEvent, reportVisit } from "@heymoon/web-kit/visitor";
import { useEffect } from "react";
import { Landing } from "./site/Landing";

/** A visitor who stays this long, or scrolls this far down the page, has engaged with the landing. */
const ENGAGED_AFTER_MS = 15_000;
const ENGAGED_SCROLL = 0.5;

function useVisitReport() {
  useEffect(() => {
    void reportVisit("home");
    let done = false;
    const engaged = () => {
      if (done) return;
      done = true;
      cleanup();
      void reportEvent("landing_engaged");
    };
    const onScroll = () => {
      const height = document.documentElement.scrollHeight;
      if (height > 0 && (window.scrollY + window.innerHeight) / height >= ENGAGED_SCROLL) engaged();
    };
    const timer = window.setTimeout(engaged, ENGAGED_AFTER_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    }
    return cleanup;
  }, []);
}

export function App() {
  useVisitReport();
  return <Landing initial="brands" />;
}
