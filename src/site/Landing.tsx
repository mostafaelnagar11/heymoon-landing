/* The landing (the new design, ported from heymoon-agentic-landing-page).
 *
 * The first load is the hero; every section below it arrives in its own chunk
 * (React.lazy), each in its own Suspense so the page fills in from the top. The
 * whole tree is keyed by the language: a switch remounts it, so the sky, the
 * sample run and every section start over in the other language rather than
 * being patched in place. */
import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
} from "react";
import { useTranslation } from "react-i18next";
import { siteCopy } from "./copy";
import type { Audience } from "./data/types";
import { Hero } from "./hero/Hero";
import { AudienceProvider, Swap, useAudience } from "./lib/audience";
import { CurrentChatProvider } from "./lib/exits";
import { LiftProvider } from "./lib/lift";
import { PlaybackProvider } from "./lib/playback";
import { Providers } from "./lib/providers";
import { LiftTrack, Sheet } from "./shell/Lift";
import { Nav } from "./shell/Nav";
import { SkipLink } from "./shell/SkipLink";
import { SrStatus } from "./ui/SrStatus";
import "./site.css";

/* React.lazy of a named export. */
// biome-ignore lint/suspicious/noExplicitAny: a lazy component takes whatever props its export takes.
const named = <K extends string, M extends Record<K, ComponentType<any>>>(
  load: () => Promise<M>,
  key: K,
) => lazy(async () => ({ default: (await load())[key] }));

const WorkSection = named(() => import("./window/WorkSection"), "WorkSection");
const RunStage = named(() => import("./run/RunStage"), "RunStage");
const NumberSection = named(
  () => import("./number/NumberSection"),
  "NumberSection",
);
const AgentsBand = named(() => import("./agents/AgentsBand"), "AgentsBand");
const Connects = named(() => import("./close/Connects"), "Connects");
const Close = named(() => import("./close/Close"), "Close");
const Footer = named(() => import("./close/Footer"), "Footer");
/* The launcher shows after 4s or a first scroll and does nothing until then. */
const Promo = named(() => import("./promo/Promo"), "Promo");

/** div.landing-root: data-dawn is set by startDawn(); relative; isolate. */
function LandingRoot({ children }: { children: ReactNode }) {
  /* The Arabic page reads right to left, all of it (Mostafa, 16 Dec); English stays left to right. */
  const { i18n } = useTranslation();
  return (
    <div
      dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"}
      className="landing-root relative isolate"
    >
      {children}
    </div>
  );
}

/** The tab's title follows the audience after a switch, and is given back on the way out. Until a
 *  switch the pre-rendered title (src/pages.ts) stays: crawlers that run the script read it too. */
function DocumentTitle() {
  const { audience, switches } = useAudience();
  useEffect(() => {
    if (switches === 0) return;
    const before = document.title;
    document.title = siteCopy()[audience].meta.title;
    return () => {
      document.title = before;
    };
  }, [audience, switches]);
  return null;
}

function Page({ initial }: { initial: Audience }) {
  return (
    <AudienceProvider initial={initial}>
      <PlaybackProvider>
        <LandingRoot>
          <DocumentTitle />
          <SkipLink />
          <Nav />
          {/* Right after the nav in the DOM: Tab meets the launcher after the nav's controls and before main. */}
          <Suspense fallback={null}>
            <Promo />
          </Suspense>
          <main id="main" tabIndex={-1} className="outline-none">
            <LiftProvider /* owns heroExit: LiftTrack AND Sheet must both be inside it */
            >
              <LiftTrack>
                <Hero />
              </LiftTrack>
              <Sheet>
                <Swap>
                  {(a) => (
                    <>
                      <Suspense fallback={null}>
                        <WorkSection audience={a} />
                      </Suspense>
                      <Suspense fallback={null}>
                        <RunStage audience={a} />
                      </Suspense>
                      <Suspense fallback={null}>
                        <NumberSection audience={a} />
                      </Suspense>
                      <Suspense fallback={null}>
                        <AgentsBand audience={a} />
                      </Suspense>
                      <Suspense fallback={null}>
                        <Connects audience={a} />
                      </Suspense>
                    </>
                  )}
                </Swap>
              </Sheet>
            </LiftProvider>
            <Suspense fallback={null}>
              <Close />
            </Suspense>
          </main>
          <Suspense fallback={null}>
            <Footer /* dawn-fade */ />
          </Suspense>
          <SrStatus />
        </LandingRoot>
      </PlaybackProvider>
    </AudienceProvider>
  );
}

/* The landing is laid out left to right in both languages (Arabic lines still read right to left).
   Everything that mirrors (Tailwind's rtl:, the CSS modules' [dir="rtl"], useDir, the sky) reads the
   document's direction, so the document is ltr while the landing is on screen, and gets the language's
   own direction back on the way out. A layout effect, so the first paint is already ltr; it runs after
   web-kit's languageChanged handler has set the language's direction. */
function useLtrDocument(language: string) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    /* Arabic is rtl through and through now (Mostafa, 16 Dec), so everything that mirrors follows it. */
    root.dir = language.startsWith("ar") ? "rtl" : "ltr";
    return () => {
      root.dir = language.startsWith("ar") ? "rtl" : "ltr";
    };
  }, [language]);
}

export function Landing({ initial }: { initial: Audience }) {
  const { i18n } = useTranslation();
  useLtrDocument(i18n.language);
  return (
    <Providers>
      {/* Outside the language key: a switch of language does not ask the BFF again. */}
      <CurrentChatProvider>
        <Page key={i18n.language} initial={initial} />
      </CurrentChatProvider>
    </Providers>
  );
}
