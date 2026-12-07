/* The sample run every section shows: demo.json (bound from the product by the
   prototype's bind-demo), with its visible sentences in Arabic from demo.ar.json.
   Ids, roles, agent and brand names, money and the handle stay as they are. */
import { i18n } from "@heymoon/web-kit/i18n";
import ar from "./demo.ar.json";
import raw from "./demo.json";
import type { DemoData } from "./types";

/* resolveJsonModule widens literals; correctness comes from the typed bind. */
const EN = raw as unknown as DemoData;
const KEPT = new Set([
  "key",
  "stream",
  "role",
  "name",
  "agent",
  "agents",
  "hash",
  "brand",
  "shownUrl",
  "shownHandle",
  "platforms",
  "totalText",
  "text",
  "last4",
  "multipleText",
  "roasText",
]);
const AR_WORDS: Record<string, string> = ar;

function translate<T>(value: T, field: string | null): T {
  if (typeof value === "string") {
    return (
      field !== null && KEPT.has(field) ? value : (AR_WORDS[value] ?? value)
    ) as T;
  }
  if (Array.isArray(value))
    return value.map((item) => translate(item, field)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, translate(item, key)]),
    ) as T;
  }
  return value;
}

let arabic: DemoData | null = null;

/** The sample run in the current language. */
export function siteDemo(): DemoData {
  if (!i18n.language.startsWith("ar")) return EN;
  arabic ??= translate(EN, null);
  return arabic;
}
