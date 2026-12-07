/** Tells the BFF what a landing visitor did between the funnel's steps (`TrackEvent`), for NASA's drop-offs. */
import type { TrackEvent, TrackReason, TrackRequest } from "../types";
import { sendTrack } from "../api";
import {
  browserStorage,
  visitorId as browserVisitorId,
  type KeyValueStore,
} from "./visitor-id";

/** The storage key that remembers the UTC day an event (and reason) was last sent. */
export const eventDayKey = (event: TrackEvent, reason?: TrackReason) =>
  `heymoon.track.${event}${reason ? `.${reason}` : ""}.day`;

export interface EventDeps {
  store: () => KeyValueStore | null;
  now: () => Date;
  visitorId: () => string;
  send: (body: TrackRequest) => Promise<unknown>;
}

/**
 * A reporter: each event once per visitor per UTC day (kept in storage, and in memory so a blocked
 * storage still sends at most once per page load). NASA counts visitors, so a repeat adds nothing. Best
 * effort: it never throws, shows nothing, and does not retry; a lost event costs one count. A refused
 * personal inbox goes with its address and once per address, tracked in memory only so the address never
 * lands in storage.
 */
export function createEventReporter(
  deps: EventDeps,
): (event: TrackEvent, reason?: TrackReason, email?: string) => Promise<void> {
  const sent = new Map<string, string>();
  return async (event, reason, email) => {
    try {
      const day = deps.now().toISOString().slice(0, 10);
      const address = email?.trim().toLowerCase();
      const key = eventDayKey(event, reason);
      const memoryKey = address ? `${key}:${address}` : key;
      if (sent.get(memoryKey) === day) return;
      sent.set(memoryKey, day);
      if (!address) {
        const store = deps.store();
        try {
          if (store?.getItem(key) === day) return;
          store?.setItem(key, day);
        } catch {
          // Blocked: the in-memory day still limits this page load.
        }
      }
      await deps.send({
        visitorId: deps.visitorId(),
        event,
        ...(reason ? { reason } : {}),
        ...(email?.trim() ? { email: email.trim() } : {}),
      });
    } catch {
      // Reporting must never break the page.
    }
  };
}

/** Reports a landing event (see `createEventReporter`). */
export const reportEvent: (
  event: TrackEvent,
  reason?: TrackReason,
  email?: string,
) => Promise<void> = createEventReporter({
  store: browserStorage,
  now: () => new Date(),
  visitorId: browserVisitorId,
  send: (body) => sendTrack(body),
});

/** A KSA landing page's button pressed with a store given (`lp_start_clicked`): the funnel's Start clicked.
 *  Once per visitor, page and UTC day, kept as `createEventReporter` keeps an event; best effort, never
 *  throws. */
export function createLandingStartReporter(
  deps: EventDeps,
): (page: "lp6" | "lp7") => Promise<void> {
  const sent = new Map<string, string>();
  return async (page) => {
    try {
      const day = deps.now().toISOString().slice(0, 10);
      const key = `heymoon.track.lp_start_clicked.${page}.day`;
      if (sent.get(key) === day) return;
      sent.set(key, day);
      const store = deps.store();
      try {
        if (store?.getItem(key) === day) return;
        store?.setItem(key, day);
      } catch {
        // Blocked: the in-memory day still limits this page load.
      }
      await deps.send({
        visitorId: deps.visitorId(),
        event: "lp_start_clicked",
        page,
      });
    } catch {
      // Reporting must never break the page.
    }
  };
}

/** Reports a landing page's button press (see `createLandingStartReporter`). */
export const reportLandingStart: (page: "lp6" | "lp7") => Promise<void> =
  createLandingStartReporter({
    store: browserStorage,
    now: () => new Date(),
    visitorId: browserVisitorId,
    send: (body) => sendTrack(body),
  });
