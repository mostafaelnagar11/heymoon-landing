/** Tells the BFF this visitor opened the landing page: the funnel's first step. */
import type { LandingPage, VisitRequest } from "../types";
import { ApiError, sendVisit } from "../api";
import {
  browserStorage,
  visitorId as browserVisitorId,
  type KeyValueStore,
} from "./visitor-id";

export const VISIT_DAY_KEY = "heymoon.visit.day";

/** The storage key of the UTC day a page's visit was last reported: the home page keeps its old key. */
export const visitDayKey = (page: LandingPage = "home"): string =>
  page === "home" ? VISIT_DAY_KEY : `heymoon.visit.${page}.day`;

const UTM_MAX = 100;

/** The home page's visit path: the landing, `/` (a trailing slash makes no difference).
 *  `/creators` redirects to `/`, so the pathname seen after it is `/`. The KSA landing pages are
 *  visits too (`visitPage`); the dashboard, the chat, sign-in and the payment return are not. In a
 *  `VITE_HOME=lp` build `/` redirects to LP6 inside the router, so the visit is LP6's. */
export function isVisitPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === "";
}

const LANDING_PAGE_PATH = /^\/lp\/(?:ar|en)\/(lp6|lp7)\/?$/i;

/** The page a visit is counted on: `home` for the landing (`isVisitPath`), `lp6` or `lp7` for a KSA landing
 *  page (`/lp/{ar|en}/LP6`, any case; LP1 to LP5 redirect to LP6 before it renders), else null. */
export function visitPage(pathname: string): LandingPage | null {
  if (isVisitPath(pathname)) return "home";
  const match = LANDING_PAGE_PATH.exec(pathname);
  return match ? (match[1]?.toLowerCase() as "lp6" | "lp7") : null;
}

type VisitUtm = Omit<VisitRequest, "visitorId" | "page">;

const UTM_PARAMS: [keyof VisitUtm, string][] = [
  ["utmSource", "utm_source"],
  ["utmMedium", "utm_medium"],
  ["utmCampaign", "utm_campaign"],
  ["utmContent", "utm_content"],
  ["utmTerm", "utm_term"],
];

/** The UTM params of a query string, trimmed to 100 characters; absent or blank ones are left out. */
export function visitUtm(search: string): VisitUtm {
  const params = new URLSearchParams(search);
  const utm: VisitUtm = {};
  for (const [field, name] of UTM_PARAMS) {
    const value = params.get(name)?.trim().slice(0, UTM_MAX);
    if (value) utm[field] = value;
  }
  return utm;
}

export interface VisitDeps {
  store: () => KeyValueStore | null;
  now: () => Date;
  visitorId: () => string;
  search: () => string;
  send: (body: VisitRequest) => Promise<unknown>;
}

/**
 * A reporter: once per visitor per UTC day (the day is kept in storage; in memory too,
 * so a blocked storage still reports at most once per page load and a double effect under
 * StrictMode sends once). A page load whose URL carries UTM tags reports even when the day
 * is already reported, so an ad click after an untagged visit that day is not lost (the BFF
 * keys it by its tags, so a reload with the same tags is stored once). Best effort: it never throws and shows nothing. The send goes through
 * the typed client (`heymoon.visit`), which takes no `keepalive`. A failure that may pass (a network
 * error, a 5xx, or a 429: the BFF limits visits per IP and many visitors share a carrier's IP)
 * puts the stored day back so the next page load retries; any other 4xx (422) will not get
 * better, so the day stays set. Each page (the home page, LP6, LP7) is a visit of its own, kept
 * under its own day, so a visitor who opens the home page and then LP6 the same day reports both.
 */
export function createVisitReporter(
  deps: VisitDeps,
): (page?: LandingPage) => Promise<void> {
  const lastDays = new Map<LandingPage, string>();
  return async (page = "home") => {
    try {
      const day = deps.now().toISOString().slice(0, 10);
      if (lastDays.get(page) === day) return;
      const key = visitDayKey(page);
      const utm = visitUtm(deps.search());
      const tagged = Object.keys(utm).length > 0;
      const store = deps.store();
      let before: string | null = null;
      try {
        before = store?.getItem(key) ?? null;
      } catch {
        // Blocked: the in-memory day still limits this page load.
      }
      lastDays.set(page, day);
      if (before === day && !tagged) return;
      try {
        store?.setItem(key, day);
      } catch {
        // As above.
      }
      try {
        await deps.send({
          visitorId: deps.visitorId(),
          ...(page === "home" ? {} : { page }),
          ...utm,
        });
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status < 500 &&
          error.status !== 429
        )
          return;
        // Not delivered, and worth another try on the next page load.
        try {
          if (before === null) store?.removeItem?.(key);
          else store?.setItem(key, before);
        } catch {
          // Nothing more to do.
        }
      }
    } catch {
      // Reporting a visit must never break the page.
    }
  };
}

/** Reports this page load's visit to `page` (see `createVisitReporter`; `visitPage` names it); the home page
 *  when absent. */
export const reportVisit: (page?: LandingPage) => Promise<void> =
  createVisitReporter({
    store: browserStorage,
    now: () => new Date(),
    visitorId: browserVisitorId,
    search: () => globalThis.location?.search ?? "",
    send: (body) => sendVisit(body),
  });
