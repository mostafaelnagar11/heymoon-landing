/* The footer (SPEC §5.6, B13): the planet's ground continued under the close. One row with the
   wordmark and the site links, then the giant dotted wordmark cropped by the page bottom. It fades
   with the dawn (dawn-fade); the Landing root behind it turns #F6F4FC (§1.8). No copyright line
   (ruling 30). Brands only for now, so no audience links: the wordmark goes home, then the dashboard. */
import { useRef } from "react";
import { siteCopy } from "../copy";
import { useAudience, useAudienceLink } from "../lib/audience";
import { useLoginLink } from "../lib/exits";
import { Wordmark } from "../ui/Wordmark";
import s from "./close.module.css";
import { GiantWordmark } from "./GiantWordmark";

const LINK = `${s.link} rounded-[4px] text-micro text-white/72 hover:text-white aria-[current=page]:text-white/92`;

export function Footer() {
  const { audience } = useAudience();
  const ref = useRef<HTMLElement>(null);
  const home = useAudienceLink(audience, "nav");
  const login = useLoginLink(audience);

  return (
    <footer
      ref={ref}
      data-surface="night"
      className="dawn-fade relative bg-night-0 text-white"
    >
      <div className="mx-auto max-w-text px-[var(--gutter)]">
        <div className="flex h-16 items-center justify-between gap-6 border-t border-white/8">
          <a {...home} className="-mx-1 rounded-[6px] px-1 py-1">
            <Wordmark size="sm" tone="night" />
          </a>
          {/* Its only link is Login, so no nav where Login is hidden (loginHidden in lib/exits). */}
          {!login.hidden && (
            <nav aria-label={siteCopy().shared.footerNav} className={s.links}>
              <a {...login.link} className={LINK}>
                {login.continuing
                  ? siteCopy().shared.footerLinks.continue
                  : siteCopy().shared.footerLinks.dashboard}
              </a>
            </nav>
          )}
        </div>
      </div>
      <GiantWordmark target={ref} />
    </footer>
  );
}
