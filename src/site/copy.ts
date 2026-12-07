/* The site's words, in the shape the sections read: siteCopy()[audience].work.h2,
   siteLabels().brands.phase(2). The strings live in locales/{en,ar}.json under
   `site`; this file only adds what is not copy (which field icon, which query
   param, which headline line carries the gradient) and turns each templated line
   into a function that interpolates through i18next. Built once per language. */
import { i18n } from "@heymoon/web-kit/i18n";
import type en from "../locales/en.json";
import type { Audience, DemoData, Rung } from "./data/types";

type Site = (typeof en)["site"];
type Vars = Record<string, string | number>;

const tx = (key: string, vars?: Vars): string => i18n.t(`site.${key}`, vars);
const list = (xs: string[]): string =>
  new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(xs);
const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
const secs = (ms: number): string => (ms / 1000).toFixed(1);

function build() {
  const s = i18n.t("site", { returnObjects: true }) as Site;
  const brands = s.brands;
  const creators = s.creators;
  /* Templates used only to build other lines, kept out of the copy itself. */
  const { pick: _pick, ...creatorsWork } = creators.work;
  const { shareCount: _shareCount, ...creatorsNumber } = creators.number;
  return {
    shared: s.shared,
    brands: {
      ...brands,
      h1: { ...brands.h1, gradDesktop: 1, gradPhone: 2 },
      field: {
        ...brands.field,
        icon: "globe",
        param: "url",
        inputMode: "url" as const,
        askNote: (store: string) => tx("brands.field.askNote", { store }),
        askContinue: (store: string) =>
          tx("brands.field.askContinue", { store }),
        askStart: (store: string) => tx("brands.field.askStart", { store }),
        notYou: (store: string) => tx("brands.field.notYou", { store }),
      },
      work: {
        ...brands.work,
        acts: brands.work.acts.map((act, i) => ({
          title: act.title,
          body: (d: DemoData) =>
            i === 2
              ? tx("brands.work.acts.2.body", {
                  pay: d.brands.plan.pay.text,
                  unlockPct: d.brands.unlockPct,
                })
              : act.body,
        })),
        summary: (d: DemoData) =>
          tx("brands.work.summary", {
            url: d.brands.shownUrl,
            readAgents: cap(d.brands.read.agentWord),
            readSeconds: secs(d.brands.read.totalMs),
            buildAgents: d.brands.build.agentWord,
            phase: tx("labels.brands.phase", { n: d.brands.ladder[0].phaseNo }),
            pay: d.brands.plan.pay.text,
            markets: list(d.brands.plan.markets),
            creators: cap(d.brands.plan.creatorWord),
          }),
      },
      run: {
        ...brands.run,
        steps: brands.run.steps.map((step) => ({
          ...step,
          credit: (_: DemoData) => step.credit,
        })),
      },
      number: {
        ...brands.number,
        figureNote: (budget: string, multiples: string) =>
          tx("brands.number.figureNote", { budget, multiples }),
        chip: (r: Rung) =>
          tx("brands.number.chip", {
            phase: r.phaseNo,
            multiple: r.multipleText,
          }),
        shortNote: (
          phaseBudget: string,
          multiple: string,
          guaranteed: string,
          made: string,
          reached: string,
          missed: string,
          refund: string,
        ) =>
          tx("brands.number.shortNote", {
            phaseBudget,
            multiple,
            guaranteed,
            made,
            reached,
            missed,
            refund,
          }),
      },
      promo: {
        ...brands.promo,
        headline: (d: DemoData) =>
          tx("brands.promo.headline", { agents: d.brands.promoAgentWord }),
      },
    },
    creators: {
      ...creators,
      h1: { ...creators.h1, gradDesktop: 1, gradPhone: 2 },
      field: {
        ...creators.field,
        icon: "at",
        param: "h",
        inputMode: "text" as const,
      },
      work: {
        ...creatorsWork,
        acts: creators.work.acts.map((act) => ({
          title: act.title,
          body: (_: DemoData) => act.body,
        })),
        summary: (d: DemoData) =>
          tx("creators.work.summary", {
            handle: d.creators.shownHandle,
            readers: cap(d.creators.readerWord),
            readSeconds: secs(d.creators.read.totalMs),
            count: cap(d.creators.picks.countWord),
            level: d.creators.match.levelWord,
            picks: list(
              d.creators.picks.items.map((p) =>
                tx("creators.work.pick", { brand: p.brand, share: p.sharePct }),
              ),
            ),
          }),
      },
      run: {
        ...creators.run,
        steps: creators.run.steps.map((step, i) => ({
          ...step,
          credit: (d: DemoData) =>
            i === 0
              ? tx("creators.run.steps.0.credit", {
                  readers: d.creators.readerWord,
                })
              : step.credit,
        })),
      },
      number: {
        ...creatorsNumber,
        shareFigure: (min: number, max: number) =>
          tx("creators.number.shareFigure", { min, max }),
        shareNote: (count: number) =>
          tx("creators.number.shareNote", { count }),
        shareSpoken: (
          total: number,
          min: number,
          max: number,
          counts: { pct: number; count: number }[],
        ) =>
          tx("creators.number.shareSpoken", {
            total,
            min,
            max,
            counts: shareCounts(counts),
          }),
        shareSpokenFallback: (
          min: number,
          max: number,
          counts: { pct: number; count: number }[],
        ) =>
          tx("creators.number.shareSpokenFallback", {
            min,
            max,
            counts: shareCounts(counts),
          }),
      },
      promo: {
        ...creators.promo,
        headline: (_: DemoData) => creators.promo.headline,
      },
    },
  };
}

const shareCounts = (counts: { pct: number; count: number }[]): string =>
  counts
    .map((c) =>
      tx("creators.number.shareCount", { count: c.count, pct: c.pct }),
    )
    .join(", ");

function buildLabels() {
  const l = i18n.t("site.labels", { returnObjects: true }) as Site["labels"];
  return {
    brands: {
      ...l.brands,
      vat: (budget: string, vat: string) =>
        tx("labels.brands.vat", { budget, vat }),
      card: (last4: string) => tx("labels.brands.card", { last4 }),
      pay: (total: string) => tx("labels.brands.pay", { total }),
      phase: (n: number) => tx("labels.brands.phase", { n }),
    },
    creators: {
      ...l.creators,
      tiersRest: (n: number) => tx("labels.creators.tiersRest", { n }),
      join: (brand: string) => tx("labels.creators.join", { brand }),
      checkLine: (product: string, brand: string, dueIn: string) =>
        tx("labels.creators.checkLine", { product, brand, dueIn }),
      toFix: (n: number) => tx("labels.creators.toFix", { n }),
    },
  };
}

export type SiteCopy = ReturnType<typeof build>;
/** One audience's copy. siteCopy()[audience] has this type. */
export type AudienceCopy = SiteCopy[Audience];

let built: {
  language: string;
  copy: SiteCopy;
  labels: ReturnType<typeof buildLabels>;
} | null = null;
const current = () => {
  if (built?.language !== i18n.language) {
    built = { language: i18n.language, copy: build(), labels: buildLabels() };
  }
  return built;
};

/** The site's copy in the current language. */
export const siteCopy = (): SiteCopy => current().copy;
/** Product chrome inside the mocks (buttons, labels), in the current language. */
export const siteLabels = () => current().labels;
