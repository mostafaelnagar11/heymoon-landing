/* The consent line on the hero: what a visitor agrees to by starting a chat from the field, Moontech's
   terms (the page legal keeps current; the privacy policy is left out until legal updates it). It opens in a new tab, so the landing
   stays where it was. It is always on screen: under the chips, and while the field shows a line under it
   (the error, the signed-in bar) the chips step aside and the Field draws this line below that one. */
import { siteCopy } from "../copy";

export const TERMS_URL = "https://moontech.co/termsconditions";

export function PrivacyNote({
  tone = "night",
  className = "",
}: {
  tone?: "night" | "paper";
  className?: string;
}) {
  const copy = siteCopy().shared.privacy;
  /* 60%, like the chips: 4.6:1 or more on the hero's white and grey (WCAG AA at 13px); 50% was 3.4:1. */
  const link = `underline underline-offset-2 transition-colors ${tone === "paper" ? "hover:text-lp-ink" : "hover:text-white"}`;
  return (
    <p
      data-privacy=""
      className={`px-4 text-center text-micro ${tone === "paper" ? "text-lp-ink/60" : "text-white/60"} ${className}`}
    >
      {copy.lead}{" "}
      <a
        href={TERMS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        {copy.terms}
      </a>
      .
    </p>
  );
}
