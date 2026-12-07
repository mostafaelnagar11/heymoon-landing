/* Where the site hands over to the product. The only module here that knows the
   app's routes or calls the BFF: everything else is the page itself.
   - brands: the field opens the onboarding chat (a new session, the store link or
     the brand's words as its first message); Login is the dashboard sign-in.
     While the browser is signed in to a chat (the BFF's `hm_chat` cookie), Login
     becomes "Continue your chat", and the field goes back to that chat instead of
     starting a new sign-up: the same store or words reopen it, another store asks.
   - creators: no creator product yet, so their field and Login say it is coming. */
import {
  type CurrentChat,
  createSession,
  currentChat,
} from "@heymoon/web-kit/api/session";
import { routes } from "@heymoon/web-kit/routes";
import { reportEvent } from "@heymoon/web-kit/visitor";
import { toast } from "@moontech-org/tool-web-core/toast";
import {
  createContext,
  createElement,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { useNavigate } from "@heymoon/web-kit/navigate";
import { siteCopy } from "../copy";
import type { Audience } from "../data/types";
import { normaliseUrl, usableUrl } from "./field";

export type { CurrentChat };

/** The chat for a brand, with what it typed as the chat's first message. */
export async function chatHref(firstMessage: string): Promise<string> {
  let session: string;
  try {
    session = await createSession();
  } catch (error) {
    // NASA's drop-offs: the brand typed its store and the chat could not start.
    void reportEvent("session_create_failed");
    throw error;
  }
  const query = new URLSearchParams({ session, url: firstMessage });
  return `${routes.results}?${query.toString()}`;
}

/** Back to the signed-in chat; `message` is sent there once, as the brand's next words. */
export function continueHref(chat: CurrentChat, message?: string): string {
  const query = new URLSearchParams({ session: chat.sessionId });
  if (message) query.set("message", message);
  return `${routes.results}?${query.toString()}`;
}

/** The store a chat signed in for, as the field shows it ("nayomi.com"); null when unknown. */
export function chatStore(chat: CurrentChat): string | null {
  return chat.website ? normaliseUrl(chat.website) || null : null;
}

/** What a brand's field does with what was typed:
    - new: no chat to go back to, so a new one starts (chatHref);
    - continue: the signed-in chat, with the words as a message (none for its own store);
    - ask: another store, so the brand picks: that chat, or a new sign-in for this store. */
export type FieldExit =
  | { kind: "new" }
  | { kind: "continue"; href: string }
  | { kind: "ask"; store: string };

export function fieldExit(chat: CurrentChat | null, raw: string): FieldExit {
  if (!chat) return { kind: "new" };
  const url = usableUrl(raw);
  if (!url) return { kind: "continue", href: continueHref(chat, raw.trim()) };
  return url === chatStore(chat)
    ? { kind: "continue", href: continueHref(chat) }
    : { kind: "ask", store: url };
}

const CurrentChatContext = createContext<CurrentChat | null>(null);

/** Asks the BFF once per landing visit which chat this browser is signed in to. */
export function CurrentChatProvider({ children }: { children: ReactNode }) {
  const [chat, setChat] = useState<CurrentChat | null>(null);
  useEffect(() => {
    let live = true;
    void currentChat().then((found) => {
      if (live) setChat(found);
    });
    return () => {
      live = false;
    };
  }, []);
  return createElement(CurrentChatContext.Provider, { value: chat }, children);
}

/** The signed-in chat, or null (signed out, or not known yet). */
export function useCurrentChat(): CurrentChat | null {
  return useContext(CurrentChatContext);
}

/** A click the page handles itself: the main button, no modifier (those open a tab). */
export function plainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !(
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

/** Where Login goes: the signed-in chat for a brand that has one, else the dashboard sign-in. */
export function loginTarget(
  audience: Audience,
  chat: CurrentChat | null,
): { href: string; continuing: boolean } {
  return audience === "brands" && chat
    ? { href: continueHref(chat), continuing: true }
    : { href: routes.dashboardSignIn, continuing: false };
}

/** Hosts that show no Login link (nav and footer): only stg.heymoon.ai. Every other host,
    heymoon.stg.moontech.co and heymoon.ai included, keeps it. */
const NO_LOGIN_HOSTS: ReadonlySet<string> = new Set(["stg.heymoon.ai"]);

/** Whether the Login link is hidden on `host` (by default the page's own host). */
export function loginHidden(
  host: string = typeof window === "undefined" ? "" : window.location.hostname,
): boolean {
  return NO_LOGIN_HOSTS.has(host.toLowerCase());
}

/** Props for a Login link: the dashboard sign-in (or the signed-in chat) for brands,
    a note for creators. `continuing` picks its label; `hidden` is true on a host that shows
    no Login (`loginHidden`). */
export function useLoginLink(audience: Audience): {
  link: {
    href: string;
    onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
  };
  continuing: boolean;
  hidden: boolean;
} {
  const navigate = useNavigate();
  const { href, continuing } = loginTarget(audience, useCurrentChat());
  return {
    link: {
      href,
      onClick: (event) => {
        // NASA's drop-offs: a brand went to the dashboard sign-in instead of the chat.
        if (audience === "brands" && !continuing)
          void reportEvent("login_clicked");
        if (!plainClick(event)) return;
        event.preventDefault();
        if (audience === "creators") toast.info(siteCopy().shared.creatorsSoon);
        else navigate(href);
      },
    },
    continuing,
    hidden: loginHidden(),
  };
}
