/* What the two fields accept. Plain string handling, copied from the product so the site never
   imports product code (§4.1 import rule 1). scripts/bind-demo.ts parity-tests every export here
   against the product's own functions on every bind. */

/** trim, lowercase, strip `https?://` and `www.`, drop the path. Copy of B lib/mock/reads.ts. */
export function normaliseUrl(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

/** A store link the product can read, or null. */
export function usableUrl(raw: string): string | null {
  const url = normaliseUrl(raw);
  return url.includes(".") ? url : null;
}

/** Copy of C lib/handle.ts: a URL, a trailing slash, a query string, an "@" in front, capitals and
    stray spaces all reduce to the bare handle. */
export const handleKey = (raw: string): string => {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/[?#].*$/, "");
  const path = s
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^[^/\s]+\.[a-z]{2,}\//, "");
  const last = path.split("/").filter(Boolean).pop() ?? "";
  return last.replace(/^@/, "").replace(/\s+/g, "");
};

/** Copy of C lib/handle.ts: "@name", or null if nothing usable was typed. */
export const displayHandle = (
  raw: string | null | undefined,
): string | null => {
  const key = raw ? handleKey(raw) : "";
  return key ? `@${key}` : null;
};

/* Verbatim from app/(creators)/creators/v1/page.tsx. handleKey already reduces a pasted profile link
   to the handle it names, so what is left to refuse is stray punctuation and a bare site with no
   profile on it ("instagram.com", "https://www.tiktok.com"). */
const HANDLE = /^[a-z0-9._]{1,30}$/;
const BARE_SITE = /^([a-z0-9-]+\.)?(instagram|tiktok)\.com$/;

export const usableHandle = (raw: string): string | null => {
  const key = handleKey(raw);
  return HANDLE.test(key) && !BARE_SITE.test(key) ? displayHandle(raw) : null;
};

/* ONE box for everybody (Mansour, 14 Dec 2026): the visitor writes whatever, and what it wrote says who
   takes it. A store link or plain words go to MoonShot AI (the brand conversation). A handle, a profile
   link, or somebody saying it is a creator goes to MoonSearch AI. Nothing typed is ever refused; only an
   empty box is. */
export type Entry =
  | { kind: "store"; url: string }
  | { kind: "handle"; handle: string }
  | { kind: "creator"; text: string }
  | { kind: "words"; text: string };

const DOMAIN = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i;
const SOCIAL = /(^|\.)(instagram|tiktok|snapchat|youtube)\.com$/;
/* First person only: a brand also says "creators" ("I need creators for my store"), and that is MoonShot's. */
const SAYS_CREATOR =
  /\b(i'?m|i am|im|as)\s+(an?\s+)?(content\s+|ugc\s+)?(creator|influencer|tiktoker|youtuber|blogger|vlogger)\b|\bjoin\s+as\s+(an?\s+)?(content\s+)?(creator|influencer)\b|(أنا|انا)\s+(صانع|صانعة|مؤثر|مؤثرة|انفلونسر|إنفلونسر|بلوقر|بلوجر)/i;

export function readEntry(raw: string): Entry | null {
  const text = raw.trim();
  if (!text) return null;
  if (!/\s/.test(text)) {
    if (text.startsWith("@")) {
      const handle = usableHandle(text);
      if (handle) return { kind: "handle", handle };
    }
    if (DOMAIN.test(text)) {
      const url = normaliseUrl(text);
      if (!SOCIAL.test(url)) return { kind: "store", url };
      const handle = usableHandle(text);
      return handle ? { kind: "handle", handle } : { kind: "words", text };
    }
  }
  return SAYS_CREATOR.test(text)
    ? { kind: "creator", text }
    : { kind: "words", text };
}
