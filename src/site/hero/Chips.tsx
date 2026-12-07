/* The three chips under the field (SPEC §5.1.3). Pure CSS motion:
   - load: each <li> fades up at 420 + 35·i ms (motion-safe, from the server HTML);
   - switch: the list is keyed by audience, so it remounts and its words blur in from 200 ms, 35 ms apart
     (hero.module.css). Words are the smallest split (rule 2.4.5).
   Hidden while the field shows a message (hero.module.css, by :has()). */
import type { CSSProperties } from "react";
import { siteCopy } from "../copy";
import { useAudience } from "../lib/audience";
import { Check } from "../ui/icons";
import s from "./hero.module.css";

export function Chips({
  tone = "night",
  className = "",
}: {
  tone?: "night" | "paper";
  className?: string;
}) {
  const { audience, switches } = useAudience();
  const load = switches === 0;
  let w = 0;
  return (
    <ul
      key={audience}
      data-chips=""
      data-anim={load ? "load" : "switch"}
      className={`${s.chipList} flex max-w-[580px] flex-wrap justify-center gap-x-5 gap-y-2 px-4 ${className}`}
    >
      {siteCopy()[audience].chips.map((chip, i) => {
        const first = w;
        return (
          <li
            key={chip}
            className={`flex items-center gap-1.5 text-micro ${tone === "paper" ? "text-lp-ink/60" : "text-white/56"} ${load ? "motion-safe:animate-fade-up" : ""}`}
            style={load ? { animationDelay: `${420 + 35 * i}ms` } : undefined}
          >
            <Check
              size={12}
              weight="bold"
              aria-hidden
              className={`${s.word} flex-none ${tone === "paper" ? "text-brand" : "text-brand-300"}`}
              style={{ "--w": first } as CSSProperties}
            />
            {/* dir="auto": the words are inline-blocks, which bidi orders by the paragraph's direction; the
                chip takes its own text's direction instead (final round, RTL smoke). */}
            <span dir="auto">
              {chip.split(/(\s+)/).map((part, k) =>
                /^\s*$/.test(part) ? (
                  part
                ) : (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: a fixed positional list that never reorders.
                    key={k}
                    className={s.word}
                    style={{ "--w": w++ } as CSSProperties}
                  >
                    {part}
                  </span>
                ),
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
