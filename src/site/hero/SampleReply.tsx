/* The prototype's answer to a submit: which agent takes the entry and a sample first reply. The
   prototype has no backend, so the field hands each entry here (Field.tsx, VITE_PROTOTYPE) instead
   of opening the chat. The card says plainly that the replies are samples. */
import { useEffect, useState } from "react";
import { i18n } from "@heymoon/web-kit/i18n";
import { siteCopy } from "../copy";
import type { Entry } from "../lib/field";

export const SAMPLE_EVENT = "hm:sample";
export interface Sample {
  entry: Entry;
  raw: string;
}

const Dots = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    {[3, 8, 13].flatMap((y) =>
      [3, 8, 13].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />),
    )}
  </svg>
);

export function SampleReply({ className = "" }: { className?: string }) {
  const [sample, setSample] = useState<Sample | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = (e: Event) => {
      setSample((e as CustomEvent<Sample>).detail);
      setN((k) => k + 1);
    };
    window.addEventListener(SAMPLE_EVENT, on);
    return () => window.removeEventListener(SAMPLE_EVENT, on);
  }, []);
  useEffect(() => {
    if (n) document.getElementById("hm-sample")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [n]);
  if (!sample) return null;
  const c = siteCopy().shared.tryOne;
  const { entry } = sample;
  const creator = entry.kind === "handle" || entry.kind === "creator";
  const reply =
    entry.kind === "store"
      ? c.store.replace("{{v}}", entry.url)
      : entry.kind === "handle"
        ? c.handle.replace("{{v}}", entry.handle)
        : entry.kind === "creator"
          ? c.creatorReply
          : c.words;
  return (
    <section
      id="hm-sample"
      key={n}
      dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"}
      aria-live="polite"
      className={`mx-4 w-[calc(100%-32px)] max-w-[580px] rounded-[20px] bg-white/80 px-5 pt-[18px] pb-5 text-start text-lp-ink shadow-[0_0_0_1px_rgba(18,21,27,.08)] motion-safe:animate-fade-up ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span dir="ltr" className="flex items-center gap-2.5 text-[15px] font-semibold">
          <em className="grid size-[30px] place-items-center rounded-[10px] bg-lp-ink not-italic text-white">
            <Dots />
          </em>
          {creator ? "MoonSearch AI" : "MoonShot AI"}
        </span>
        <span className="rounded-full bg-brand/10 px-2.5 py-1 text-[12px] font-semibold text-brand">
          {creator ? c.creator : c.brand}
        </span>
      </div>
      <p
        dir="auto"
        className="ms-auto mt-4 w-fit max-w-[85%] rounded-[16px_16px_4px_16px] bg-lp-ink px-3.5 py-2.5 text-[15px] leading-[1.4] text-white [overflow-wrap:anywhere]"
      >
        {sample.raw.trim()}
      </p>
      <p className="mt-2.5 w-fit max-w-[90%] rounded-[16px_16px_16px_4px] bg-white px-3.5 py-2.5 text-[15px] leading-[1.45] shadow-[0_0_0_1px_rgba(18,21,27,.08)]">
        {reply}
      </p>
      <p className="mt-3.5 text-[12px] text-lp-ink/50">{c.note}</p>
    </section>
  );
}
