/* The hero (SPEC §5.1): night, sticky, and the only builder code on the first load.
   The field row is the horizon's origin: <Horizon> sits in the field's grid cell, so its vertical centre
   IS the apex (ruling 21). Everything above the fold is CSS: the line rise, the ignition, the chips'
   fade-up. JS adds the lift bindings (§5.1.5), the WebGL sky (an import() chunk) and, on desktop only,
   the toasts (lazy, gate G10). */

import { useTransform } from "motion/react";
import * as m from "motion/react-m";
import { lazy, Suspense, useRef } from "react";
import { useIsoLayoutEffect } from "../lib/iso";
import { useHeroExit } from "../lib/lift";
import { useIsPhone, useMediaQuery, useReducedMotionPref } from "../lib/prefs";
import { Field } from "../shell/Field";
import { Horizon } from "../shell/Horizon";
import { Sky } from "../sky/Sky";
import { LIFT, SKY, TOAST } from "../tokens";
import { siteCopy } from "../copy";
import { useAudience } from "../lib/audience";
import { Chips } from "./Chips";
import { Headline } from "./Headline";
import s from "./hero.module.css";
import { PrivacyNote } from "./PrivacyNote";
import { SampleReply } from "./SampleReply";
import { TryOne } from "./TryOne";

/** Which hero ships. "centered": white, the switch, the H1, the field and the chips centred, and nothing behind
    them (Mostafa, 20 Oct: "remove the star and the animation behind it, make the background white and bring the
    left side content to center"). The eclipse split it replaced is in git (sky/EclipseSky is left in place, no
    longer imported). "horizon": the original field-on-the-horizon hero, kept intact so the lead can flip back. */
const HERO_VARIANT = "centered" as "centered" | "horizon";

/** Gate G10 (ruling 34): the read replayed on the hero. On the eclipse hero that is the agent card (hero/Agents.tsx,
    brands only, at CARD_MQ), which replaces the toasts; on the horizon hero, the toasts. Refused → set false: no
    card and no toast is ever mounted (or loaded) and nothing else changes. */
const G10_SIGNED: boolean = true;
/** The toast lanes exist at ≥1024 only. Below that the chunk is never even requested. */
const TOAST_MQ = `(min-width: ${TOAST.minWidth}px)`;

/* Desktop only, client only, after hydration: its own chunk, off the first load (lead ruling, 4 Oct). */
const Toasts = lazy(() =>
  import("./Toasts").then((mod) => ({ default: mod.Toasts })),
);

/** The lift bindings (§5.1.5). Each is one array-in, array-out useTransform on heroExit, on an HTML
    element, so motion runs it as a ViewTimeline animation on the compositor. */
function useLift() {
  const heroExit = useHeroExit();
  const opacity = useTransform(heroExit, [0, 1], [1, LIFT.contentOpacity]);
  const transform = useTransform(
    heroExit,
    [0, 1],
    ["translateY(0px)", `translateY(-${LIFT.liftPx}px)`],
  );
  const dim = useTransform(heroExit, [0, 1], [0, LIFT.dim]);
  const sinkDesktop = useTransform(
    heroExit,
    [0, 1],
    ["translateY(0px)", `translateY(${SKY.sinkPx.desktop}px)`],
  );
  const sinkPhone = useTransform(
    heroExit,
    [0, 1],
    ["translateY(0px)", `translateY(${SKY.sinkPx.phone}px)`],
  );
  return { content: { opacity, transform }, dim, sinkDesktop, sinkPhone };
}

const PROTOTYPE = Boolean(import.meta.env.VITE_PROTOTYPE);

/** The line under the H1, for the audience that has one. */
function Lead() {
  const { audience } = useAudience();
  const lead = (siteCopy()[audience] as { lead?: string }).lead;
  if (!lead) return null;
  return (
    <p dir="auto" className="dawn-fade mt-5 max-w-[500px] px-4 text-center text-[17px] leading-[1.55] text-lp-ink/60 sm:text-[19px]">
      {lead}
    </p>
  );
}

export function Hero() {
  return HERO_VARIANT === "centered" ? <CenteredHero /> : <HorizonHero />;
}

/** The centred hero: on white (a paper surface, so the nav takes its light skin over it), the switch, the H1, the
    field and the chips in one centred column, and no stage. The lift still dims it as the sheet covers it. */
function CenteredHero() {
  const reduced = useReducedMotionPref();
  const lift = useLift();
  const content = reduced ? undefined : lift.content;
  return (
    <section
      data-slot="hero"
      data-surface="paper"
      aria-labelledby="hero-h1"
      className={`${s.hero} ${s.centered}`}
    >
      <div className={s.copy}>
        <m.div
          className={s.eTop}
          data-lift=""
          data-probe-scroll=""
          style={content}
        >
          <Headline stacked tone="paper" className={s.eHeadline} />
          <Lead />
        </m.div>
        <m.div
          className={s.eField}
          data-lift=""
          data-probe-scroll=""
          style={content}
        >
          <Field id="hero" placement="hero" tone="paper" />
        </m.div>
        <m.div
          className={s.eBottom}
          data-lift=""
          data-probe-scroll=""
          style={content}
        >
          {PROTOTYPE ? (
            <TryOne className="dawn-fade" />
          ) : (
            <Chips tone="paper" className={`${s.chips} ${s.eChips} dawn-fade`} />
          )}
          <PrivacyNote
            tone="paper"
            className={`${s.chips} ${s.privacy} dawn-fade`}
          />
          {PROTOTYPE && <SampleReply className="mt-6" />}
        </m.div>
      </div>
      <m.div
        aria-hidden
        data-lift="dim"
        data-probe-scroll=""
        className="pointer-events-none absolute inset-0 z-[3] bg-black opacity-0"
        style={reduced ? undefined : { opacity: lift.dim }}
      />
    </section>
  );
}

function HorizonHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const hzRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPref();
  const isPhone = useIsPhone();
  const wide = useMediaQuery(TOAST_MQ);
  const lift = useLift();

  /* Reduced motion: no bindings at all (§5.1.5). The server render is "reduced", so the HTML is static. */
  const content = reduced ? undefined : lift.content;
  const sink = reduced
    ? undefined
    : { transform: isPhone ? lift.sinkPhone : lift.sinkDesktop };

  /* The Horizon root (WP0) takes no extra attributes, so the short-screen hook is set through its ref. */
  useIsoLayoutEffect(() => {
    const hz = hzRef.current;
    if (!hz) return;
    hz.dataset.lift = "";
    hz.dataset.probeScroll = "";
  }, []);

  return (
    <section
      ref={sectionRef}
      data-slot="hero"
      data-surface="night"
      aria-labelledby="hero-h1"
      className={s.hero}
    >
      <Horizon
        ref={hzRef}
        variant="hero"
        ignite
        className={s.hzCell}
        style={sink}
      />
      <Sky hzRef={hzRef} />
      <m.div
        className={s.top}
        data-lift=""
        data-probe-scroll=""
        style={content}
      >
        <Headline />
      </m.div>
      <m.div
        className={s.fieldRow}
        data-lift=""
        data-probe-scroll=""
        style={content}
      >
        <Field id="hero" placement="hero" />
      </m.div>
      <m.div
        className={s.bottom}
        data-lift=""
        data-probe-scroll=""
        style={content}
      >
        <Chips className={`${s.chips} dawn-fade`} />
        <PrivacyNote className={`${s.chips} ${s.privacy} dawn-fade`} />
      </m.div>
      {G10_SIGNED && wide && (
        <Suspense fallback={null}>
          <Toasts heroRef={sectionRef} liftStyle={content} />
        </Suspense>
      )}
      <m.div
        aria-hidden
        data-lift="dim"
        data-probe-scroll=""
        className="pointer-events-none absolute inset-0 z-[3] bg-black opacity-0"
        style={reduced ? undefined : { opacity: lift.dim }}
      />
    </section>
  );
}
