/** The anonymous visitor id: one uuid the browser keeps forever, no personal data. It
 *  links the funnel's steps (visit, chat start, sign-in). */

export const VISITOR_KEY = "heymoon.visitor";

/** The slice of `Storage` used here, so tests can pass a fake. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** localStorage, or null when the browser blocks even looking at it. */
export function browserStorage(): KeyValueStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** A v4 uuid: `crypto.randomUUID` where it exists (it needs a secure context), else built from
 *  `crypto.getRandomValues`, else from `Math.random`. */
export function newUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof c?.getRandomValues === "function") c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * A reader of the visitor id over `store`. The first call checks the storage once, then
 * pins the id in memory for the page load, so a visit and a chat start in it always share
 * one id, even when another tab writes meanwhile or storage is blocked. With nothing valid
 * stored it mints an id and writes it only if the storage is still empty (re-read right
 * before the write): an id another tab stored first is adopted, never overwritten.
 * Every storage access is guarded.
 */
export function createVisitorId(
  store: () => KeyValueStore | null,
  mint: () => string = newUuid,
): () => string {
  let pinned: string | undefined;
  const stored = (s: KeyValueStore | null): string | undefined => {
    const saved = s?.getItem(VISITOR_KEY);
    return saved && UUID.test(saved) ? saved : undefined;
  };
  return () => {
    if (pinned) return pinned;
    let s: KeyValueStore | null = null;
    try {
      s = store();
      pinned = stored(s);
    } catch {
      s = null;
    }
    if (pinned) return pinned;
    const id = mint();
    try {
      // Another tab may have stored one since the read above.
      pinned = stored(s);
      if (!pinned) s?.setItem(VISITOR_KEY, id);
    } catch {
      // Blocked or full: the id stays in memory.
    }
    pinned ??= id;
    return pinned;
  };
}

/** The visitor id of this browser (minted on first use). */
export const visitorId: () => string = createVisitorId(browserStorage);
