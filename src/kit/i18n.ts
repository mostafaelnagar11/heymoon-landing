/* i18n for the landing. The language comes from the URL, never from storage:
   Arabic at / and /ar/..., English at /en and /en/... (src/pages.ts). The choice
   is still written to localStorage ("heymoon.lang"), which the app (the chat and
   the dashboard on the same domain) reads, so the hand-off keeps the language. */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import landingAr from "../locales/ar.json";
import landingEn from "../locales/en.json";
import kitAr from "./locales/ar.json";
import kitEn from "./locales/en.json";

export type Language = "ar" | "en";

const STORAGE_KEY = "heymoon.lang";

/** Starts i18n in `language`. Synchronous (the strings are bundled), so a server
 *  render can call it and render straight away. Safe to call again. */
export function initI18n(language: Language) {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: {
        en: { translation: { ...kitEn, ...landingEn } },
        ar: { translation: { ...kitAr, ...landingAr } },
      },
      lng: language,
      fallbackLng: "en",
      initAsync: false,
      interpolation: { escapeValue: false },
    });
  } else if (i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  if (typeof window !== "undefined") rememberLanguage(language);
}

/** Keeps the page's language for the app (localStorage) and for the edge (cookie):
 *  the UAE rule (edge/) redirects only a visitor who has never picked a language. */
export function rememberLanguage(language: Language, picked = false) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // A blocked store only costs the choice being remembered.
  }
  if (picked) {
    document.cookie = `hm_lang=${language}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  }
}

export function activeLanguage(): Language {
  return i18n.language?.startsWith("ar") ? "ar" : "en";
}

export { i18n };
