/* The language switch: a real link to the same page in the other language (the
   SEO brief, task 10), so crawlers follow it. A click also stores the choice in
   the hm_lang cookie, which stops the edge's UAE redirect for good. */
import { useTranslation } from "react-i18next";
import { alternateOf, stripBase, withBase } from "../pages";
import { type Language, rememberLanguage } from "./i18n";
import { withTracking } from "./navigate";

const DEFAULT_CLASS = "text-[13px] font-medium text-ink/70 transition hover:text-ink";

export function LanguageButton({ className }: { className?: string } = {}) {
  const { i18n, t } = useTranslation();
  const current: Language = i18n.language.startsWith("ar") ? "ar" : "en";
  const other: Language = current === "ar" ? "en" : "ar";
  const path = typeof window === "undefined" ? undefined : stripBase(window.location.pathname);
  const href = withBase(alternateOf(path, other));
  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      className={className ?? DEFAULT_CLASS}
      onClick={(event) => {
        rememberLanguage(other, true);
        // The ad's tracking parameters ride along, so the other language's hand-off still has them.
        event.currentTarget.href = withTracking(href);
      }}
    >
      {t("language.switch")}
    </a>
  );
}
