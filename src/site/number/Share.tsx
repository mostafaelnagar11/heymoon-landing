/* Creators row 2, the share (§5.4). Left: the H2, the body, "Every order is counted through" and
   the two ways an order is attributed. Right: ShareScale, "10 to 16%" at figure size over one dot
   per live campaign (16), whose dots fade in by tick once it enters. ShareScale opens with its own
   eyebrow and figure, like the paid row above it, so its column sits on the H2's cap line too. */
import { useRef } from "react";
import { siteCopy } from "../copy";
import { view } from "../data/view";
import { ShareScale } from "../mocks/ShareScale";
import { WordReveal } from "../ui/WordReveal";
import s from "./number.module.css";
import { COPY_COL, FIGURE_COL, ROW, useEntry } from "./parts";

export function Share({ className = "" }: { className?: string }) {
  const n = siteCopy().creators.number;
  const scale = useRef<HTMLDivElement>(null);
  const lit = useEntry(scale, { threshold: 0.45 }) !== "armed";

  return (
    <div className={`${ROW} ${className}`}>
      <div className={COPY_COL}>
        <WordReveal
          as="h2"
          text={n.shareH2}
          className="max-w-[16ch] text-balance text-h2 text-lp-ink"
        />
        <p className="mt-5 max-w-[48ch] text-body text-lp-ink/72">
          {n.shareBody}
        </p>
        <p className="mt-8 text-micro text-lp-ink/60">{n.counted}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {n.chips.map((c) => (
            <li
              key={c}
              className="rounded-receipt bg-lp-ink/[0.04] px-3 py-2 text-small text-lp-ink/72"
            >
              {c}
            </li>
          ))}
        </ul>
      </div>

      <div className={`${FIGURE_COL} ${s.capLine}`}>
        <div ref={scale} className="w-full">
          <ShareScale {...view.share()} lit={lit} />
        </div>
      </div>
    </div>
  );
}
