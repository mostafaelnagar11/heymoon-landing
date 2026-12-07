/* Marketing's Google Tag Manager, as the onboarding reports to it: an event pushed to `dataLayer`.
   GTM itself is the web's (apps/web/vite.config.ts, VITE_GTM_ID); without it (dev) the push lands
   in an array nobody reads. */

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** The landing's field the brand pressed Start in. */
export type FieldPlacement = "hero" | "close";

/**
 * `start_clicked`: the brand pressed Start with a store link in the field. Every press is pushed (a
 * second press is a second try); words without a link report nothing. `store` is the bare domain,
 * the same as the chat's `chat_started`. Best effort: tracking never stops the brand.
 */
export function trackStartClick(
  store: string,
  placement: FieldPlacement,
): void {
  try {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event: "start_clicked", store, placement });
  } catch {
    // Ignored on purpose.
  }
}
