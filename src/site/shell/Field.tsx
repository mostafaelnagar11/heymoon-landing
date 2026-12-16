/* The one object: the store or handle field (SPEC §5.0.9). Validate locally, then the dawn (S8), then
   the product: a brand's link or words open the chat (lib/exits.ts); a creator's handle gets the
   "coming soon" line, since there is no creator product yet. A brand signed in to a chat goes back
   to it (its own store, or words as a message), and another store asks first: that chat, or a new
   sign-in for this store. While signed in, the field is a card naming the store with Continue chat
   (CORE-535); "Start with another store" brings the input back for a new sign-in (the next submit
   starts one). One draft per audience: a URL is never a
   valid handle (ruling 25). Reads the URGENT audience. */

import { i18n } from "@heymoon/web-kit/i18n";
import { reportEvent } from "@heymoon/web-kit/visitor";
import { toast } from "@moontech-org/tool-web-core/toast";
import { animate } from "motion/react";
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "@heymoon/web-kit/navigate";
import type { FieldProps } from "../contracts";
import { siteCopy } from "../copy";
import type { Audience } from "../data/types";
import { PrivacyNote } from "../hero/PrivacyNote";
import { SAMPLE_EVENT } from "../hero/SampleReply";
import { useAudience, useWorld } from "../lib/audience";
import {
  chatHref,
  chatStore,
  continueHref,
  fieldExit,
  plainClick,
  useCurrentChat,
} from "../lib/exits";
import { type Entry, readEntry } from "../lib/field";
import { inertProp } from "../lib/iso";
import { useUncovered } from "../lib/lift";
import { usePlayback } from "../lib/playback";
import { getReducedMotion } from "../lib/prefs";
import { scrollToY } from "../lib/scroll";
import { els, getSignal, setSignal, useSignal } from "../lib/signals";
import { trackStartClick } from "../lib/tracking";
import { EASE, TYPE } from "../tokens";
import { ArrowUp, At, Brain, Globe } from "../ui/icons";
import { Moon } from "../ui/Moon";
import s from "./Field.module.css";

/** A phone or a tablet: the keyboard covers the page and the browser scrolls for it. */
const isTouch = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(pointer: coarse)").matches);
/** Long enough for the keyboard to finish closing (iOS animates it for about 250 ms). */
const KEYBOARD_CLOSE_MS = 300;
/** How long each example stays in the empty box before the next one is typed. */
const HINT_HOLD_MS = 2200;
/** Which of the three icons an entry (or the example on show) lights. */
type Mark = "store" | "handle" | "words";
const MARKS: Mark[] = ["store", "handle", "words"];
const markOf = (e: Entry): Mark =>
  e.kind === "store" ? "store" : e.kind === "words" ? "words" : "handle";

export function Field({ id, placement, tone = "night" }: FieldProps) {
  const { audience } = useAudience();
  const { focus, startDawn, resetDawn } = useWorld();
  const copy = siteCopy()[audience].field;

  /* One box, one draft: what is typed stays when the visitor switches between brands and creators. */
  const [value, setValue] = useState("");
  const entry = readEntry(value);
  const shared = siteCopy().shared.field;
  /* The example on show while the box is empty: the page's own first (a store for brands, a handle for creators). */
  const firstHint = audience === "brands" ? 0 : 1;
  const [hintMark, setHintMark] = useState<Mark>(MARKS[firstHint]);
  const mark = entry ? markOf(entry) : hintMark;
  /* The error belongs to the draft it was raised on: the other audience never shows its ring or its
     message, and a switch clears it (below), so switching back does not bring it back. */
  const [invalidFor, setInvalidFor] = useState<Audience | null>(null);
  const invalid = invalidFor === audience;
  const [going, setGoing] = useState(false);
  /* A handle, or somebody saying it is a creator, answered with "coming soon". Cleared on the next edit. */
  const [soon, setSoon] = useState(false);
  const rtl = i18n.language.startsWith("ar");
  /* Signed in, and another store was typed: the store, while the brand picks. Cleared on the next edit. */
  const [ask, setAsk] = useState<string | null>(null);
  /* Signed in, and the brand chose "Sign in with a new brand": what it types next starts a new sign-in. */
  const [fresh, setFresh] = useState(false);
  const chat = useCurrentChat();
  const navigate = useNavigate();

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const errorTimer = useRef<number | undefined>(undefined);
  /* A touch screen scrolls the page to keep the hero field above the keyboard and leaves it there when
     the keyboard goes, so each tap moved the sheet further up until it covered the field. The page's
     scroll at the tap, put back on blur. */
  const focusY = useRef<number | null>(null);
  const blurTimer = useRef<number | undefined>(undefined);
  /* The server renders the full placeholder in the hint; after that the typing writes textContent. */
  const [ssrHint] = useState<string>(shared.hints[firstHint]);

  const inputId = `${id}-${audience === "brands" ? "store" : "handle"}`;
  const errorId = `${id}-error`;

  /* Register the field for toField() and the promo. */
  useEffect(() => {
    if (placement === "hero") {
      els.heroField = rootRef.current;
      els.heroInput = inputRef.current;
    } else {
      els.closeField = rootRef.current;
      els.closeInput = inputRef.current;
    }
    return () => {
      if (placement === "hero") {
        els.heroField = null;
        els.heroInput = null;
      } else {
        els.closeField = null;
        els.closeInput = null;
      }
    };
  }, [placement]);

  useEffect(() => {
    setSignal(
      placement === "hero" ? "heroFieldHasText" : "closeFieldHasText",
      value.length > 0,
    );
  }, [value, placement]);

  /* Visibility: the hero field is visible while IO says so (64px below the top, under the nav) AND it
     is not under the sheet; the close field is IO alone (the close is not sticky). */
  const uncovered = useUncovered(rootRef);
  const inView = useRef(placement === "hero");
  const key = placement === "hero" ? "heroFieldVisible" : "closeFieldVisible";
  /* The hint's caret is the one loop the field owns: it stops under the global pause and while the field is
     off screen (final round; Field.module.css). Both stores have server snapshots, so hydration is safe. */
  const { paused } = usePlayback();
  const onScreen = useSignal(key);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        inView.current = e.isIntersecting;
        setSignal(key, inView.current && (placement !== "hero" || uncovered));
      },
      placement === "hero" ? { rootMargin: "-64px 0px 0px 0px" } : undefined,
    );
    io.observe(el);
    return () => io.disconnect();
  }, [key, placement, uncovered]);
  useEffect(() => {
    setSignal(key, inView.current && (placement !== "hero" || uncovered));
  }, [key, placement, uncovered]);

  /* The typed examples: a store link, a handle, then plain words, in a loop, so the empty box says what
     it takes without a rule written anywhere. Each is typed at 85 ms per char, held, deleted at 35 ms per
     char. The loop stops under the global pause, off screen and under reduced motion, where the example
     on show is completed and held. An audience change deletes and types that audience's own example. */
  const shownHint = useRef<string>(ssrHint);
  const hintIdx = useRef(firstHint);
  const hintAudience = useRef<Audience>(audience);
  useEffect(() => {
    const el = hintRef.current;
    if (!el) return;
    const hints = siteCopy().shared.field.hints;
    const switched = hintAudience.current !== audience;
    hintAudience.current = audience;
    let timer: number | undefined;
    const write = (t: string) => {
      shownHint.current = t;
      el.textContent = t;
    };
    const show = (i: number) => {
      hintIdx.current = i;
      setHintMark(MARKS[i]);
    };
    const still = getReducedMotion() || paused || !onScreen;
    if (still) {
      if (switched) show(firstHint);
      write(hints[hintIdx.current]);
      return;
    }
    /* What is typed after the delete: the next example, or this audience's own after a switch. */
    const next = { current: (hintIdx.current + 1) % hints.length };
    function advance() {
      next.current = (hintIdx.current + 1) % hints.length;
      del();
    }
    const typeIn = (n: number) => {
      const target = hints[hintIdx.current];
      write(target.slice(0, n));
      timer = window.setTimeout(
        n < target.length ? () => typeIn(n + 1) : advance,
        n < target.length ? TYPE.typeMs : HINT_HOLD_MS,
      );
    };
    const del = () => {
      const cur = shownHint.current;
      if (!cur.length) {
        timer = window.setTimeout(() => typeIn(1), TYPE.typeMs);
        return;
      }
      write(cur.slice(0, -1));
      if (cur.length === 1) show(next.current);
      timer = window.setTimeout(del, TYPE.deleteMs);
    };
    if (switched) {
      next.current = firstHint;
      del();
    } else if (shownHint.current !== hints[hintIdx.current])
      typeIn(shownHint.current.length + 1);
    else timer = window.setTimeout(advance, HINT_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [audience, firstHint, paused, onScreen]);

  /* Back/forward cache: the page comes back mid-dawn. */
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setGoing(false);
      resetDawn();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [resetDawn]);

  useEffect(
    () => () => {
      window.clearTimeout(errorTimer.current);
      window.clearTimeout(blurTimer.current);
    },
    [],
  );

  const clearError = () => {
    window.clearTimeout(errorTimer.current);
    setInvalidFor(null);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a switch of audience clears the other audience's error.
  useEffect(() => {
    window.clearTimeout(errorTimer.current);
    setInvalidFor(null);
    setAsk(null);
    setFresh(false);
  }, [audience]);

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value;
    setValue(v);
    if (invalid) clearError();
    setSoon(false);
    setAsk(null);
  };

  /* A composer, not a form field: Enter sends, Shift+Enter breaks the line. */
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  };

  const onFocus = () => {
    window.clearTimeout(blurTimer.current);
    // NASA's drop-offs (once a day): a brand reached for the store field.
    if (audience === "brands") void reportEvent("store_field_focused");
    if (placement === "hero" && focusY.current === null && isTouch())
      focusY.current = window.scrollY;
    setSignal("fieldFocus", placement);
    animate(
      focus,
      1,
      getReducedMotion() ? { duration: 0 } : { duration: 0.6, ease: EASE.out },
    );
  };
  const onBlur = () => {
    const release = () => {
      if (getSignal("fieldFocus") === placement) setSignal("fieldFocus", null);
    };
    const y = focusY.current;
    if (y === null || going) {
      focusY.current = null;
      release();
    } else {
      /* The keyboard is going, the browser's scroll for it would stay: put the page back where the tap
         found it now, while the keyboard still covers the bottom, so the sheet never shows as it slides
         away (waiting for it to close flashed the sheet). Once it has closed, correct again only if the
         browser moved the page meanwhile, then let the lift follow the scroll (lib/lift.tsx holds it). */
      scrollToY(y, { immediate: true });
      blurTimer.current = window.setTimeout(() => {
        if (document.activeElement === inputRef.current) return;
        focusY.current = null;
        if (Math.abs(window.scrollY - y) > 1) scrollToY(y, { immediate: true });
        release();
      }, KEYBOARD_CLOSE_MS);
    }
    animate(
      focus,
      0,
      getReducedMotion() ? { duration: 0 } : { duration: 0.6, ease: EASE.out },
    );
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (going) return;
    const raw = inputRef.current?.value ?? value;
    /* Anything typed is taken; only an empty box is refused. What was typed says who takes it (lib/field.ts). */
    const read = readEntry(raw);
    if (!read) {
      if (audience === "brands") void reportEvent("store_field_invalid");
      setInvalidFor(audience);
      inputRef.current?.focus();
      window.clearTimeout(errorTimer.current);
      errorTimer.current = window.setTimeout(
        () => setInvalidFor(null),
        TYPE.errorMs,
      );
      return;
    }
    clearError();
    /* The prototype (GitHub Pages) has no backend: a sample reply under the hero stands in for the chat. */
    if (import.meta.env.VITE_PROTOTYPE) {
      window.dispatchEvent(new CustomEvent(SAMPLE_EVENT, { detail: { entry: read, raw } }));
      return;
    }
    /* A creator: MoonSearch AI's conversation. There is no creator product behind the landing yet, so
       this is where it hands over once there is; until then, the "opens soon" line. */
    if (read.kind === "handle" || read.kind === "creator") {
      setSoon(true);
      return;
    }
    /* A brand: a link is read, words go to the conversation as the first message. */
    const url = read.kind === "store" ? read.url : null;
    const ok = read.kind === "store" ? read.url : read.text;
    // A store link pasted and Start pressed: GTM's `start_clicked`. Words without a link do not count.
    if (url) trackStartClick(url, placement);
    const exit = fresh ? { kind: "new" as const } : fieldExit(chat, raw);
    if (exit.kind === "ask") {
      setAsk(exit.store);
      return;
    }
    await go(exit.kind === "continue" ? exit.href : chatHref(ok));
  };

  /* The dawn, then the chat. */
  const go = async (to: string | Promise<string>) => {
    if (going) return;
    setAsk(null);
    setGoing(true);
    try {
      const [href] = await Promise.all([to, startDawn()]);
      navigate(href);
    } catch {
      setGoing(false);
      resetDawn();
      toast.error(siteCopy().brands.field.failed);
    }
  };

  const onContinue = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!chat || !plainClick(event)) return;
    event.preventDefault();
    void go(continueHref(chat));
  };

  const startFresh = (on: boolean) => {
    setFresh(on);
    setAsk(null);
  };
  /* "Start with another store" swaps the card for the input: focus it once it is back (not inert). */
  useEffect(() => {
    if (fresh) inputRef.current?.focus();
  }, [fresh]);

  const brandCopy = siteCopy().brands.field;
  const store = chat ? chatStore(chat) : null;
  const asking = ask !== null && audience === "brands" && !invalid;
  /* Signed in to a chat (CORE-535): the field is a card naming the store, with Continue chat as the one
     strong action, until the brand picks "Start with another store" (fresh). */
  const card = audience === "brands" && chat !== null && !fresh && !asking;
  /* Under the card: "Not nayomi.com? Start with another store". */
  const signedInLine = card && !invalid;
  /* After "Start with another store": the fresh-code note and Cancel (back to the card). */
  const freshLine =
    audience === "brands" && chat !== null && fresh && !asking && !invalid;
  const night = tone !== "paper";
  const errorLine = invalid || soon;
  const message = errorLine || asking || signedInLine || freshLine;
  const primaryButton = `inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-pill px-3 font-semibold transition-colors ${night ? "bg-white/12 text-white hover:bg-white/18" : "bg-lp-ink/6 text-lp-ink hover:bg-lp-ink/10"}`;
  const secondaryButton = `inline-flex h-7 items-center whitespace-nowrap rounded-pill px-2 font-medium transition-colors ${night ? "text-white/70 hover:text-white" : "text-lp-ink/55 hover:text-lp-ink"}`;

  return (
    <div
      ref={rootRef}
      data-field={placement}
      data-invalid={invalid ? "true" : "false"}
      /* Any line under the field (the error or "coming soon"): the chips under it step aside (hero.module.css). */
      data-message={message ? "true" : "false"}
      data-going={going ? "true" : "false"}
      data-paused={paused ? "" : undefined}
      data-off={onScreen ? undefined : ""}
      className={`${s.root} relative z-content w-[calc(100vw-32px)] max-w-[580px] sm:w-full ${placement === "hero" ? "motion-safe:animate-field-in" : ""}`}
    >
      <form
        noValidate
        onSubmit={onSubmit}
        className={`${s.form} relative h-[124px] rounded-field bg-white shadow-field sm:h-[140px]`}
        /* On white the night shadow (a white ring and a heavy black drop) reads as a smudge, so paper gets a hairline
           and a soft drop. Inline: the first-paint CSS budget has no room for another shadow utility. */
        style={
          tone === "paper"
            ? {
                boxShadow:
                  "0 0 0 1px rgb(18 21 27 / .1), 0 18px 44px -22px rgb(18 21 27 / .32)",
              }
            : undefined
        }
      >
        {/* The input row. Under the signed-in card it is inert and invisible, kept mounted so the refs, the
            hint and the layout stay as they are, and it comes back focused on "Start with another store". */}
        <div
          className={`contents ${card ? "invisible" : ""}`}
          /* The Arabic page's box is rtl (Mostafa, 16 Dec): typing starts on the right, the icon sits on the
             right and the send button on the left. Each line still reads in its own order (plaintext bidi), so
             a link or an @handle is not turned around. */
          dir={rtl ? "rtl" : undefined}
          {...inertProp(card)}
        >
          <span
            aria-hidden
            /* Bottom left of the composer, level with Start: what HeyMoon takes the text for. */
            className="pointer-events-none absolute bottom-2.5 start-2.5 grid size-11 place-items-center text-lp-ink/45 sm:bottom-3 sm:start-3 sm:size-10"
          >
            <Globe
              size={19}
              className={`${s.icon} col-start-1 row-start-1`}
              data-on={mark === "store" ? "true" : "false"}
            />
            <At
              size={19}
              className={`${s.icon} col-start-1 row-start-1`}
              data-on={mark === "handle" ? "true" : "false"}
            />
            <Brain
              size={19}
              className={`${s.icon} col-start-1 row-start-1`}
              data-on={mark === "words" ? "true" : "false"}
            />
          </span>
          <label htmlFor={inputId} className="sr-only">
            {shared.label}
          </label>
          {/* The input and the hint are dir="ltr" (a URL or a handle). The landing is laid out ltr in both
            languages (landing-root is dir="ltr"), so the icon is always on the left and the Start button on
            the right: the insets are physical and fixed, 52px on the icon side and 108px on the button side.
            No rtl: variants here: the document turns rtl for Arabic while the dawn hands over to the chat,
            and an rtl: inset then put the store under the Start button on a phone. */}
          <textarea
            ref={inputRef}
            id={inputId}
            name={copy.param}
            value={value}
            onChange={onChange}
            onFocus={onFocus}
            onBlur={onBlur}
            readOnly={going}
            placeholder=" "
            aria-invalid={invalid}
            aria-describedby={errorId}
            /* A link or a handle reads left to right; words take the direction of their own language. */
            dir={rtl ? "rtl" : entry?.kind === "words" || entry?.kind === "creator" ? "auto" : "ltr"}
            /* plaintext only once there is text: on an empty field it puts the caret on the left in Arabic. */
            style={rtl && value ? { unicodeBidi: "plaintext" } : undefined}
            inputMode="text"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            rows={2}
            onKeyDown={onKeyDown}
            className={`${s.input} absolute inset-x-0 top-0 h-[66px] w-full resize-none rounded-field bg-transparent px-5 pt-4 text-[17px] leading-[25px] tracking-[-0.01em] text-lp-ink outline-none sm:h-[78px] sm:px-6 sm:pt-5 sm:text-[18px]`}
          />
          <p
            aria-hidden
            data-hint
            className={`${s.hint} pointer-events-none absolute inset-x-0 top-0 flex h-[25px] items-center px-5 mt-4 text-[17px] tracking-[-0.01em] text-lp-ink/60 sm:mt-5 sm:px-6 sm:text-[18px]`}
            /* auto: links and handles read ltr from the left; the Arabic sentence ("اسأل HeyMoon أي شيء") types from the right, in its own order. */
            dir={rtl ? "rtl" : "auto"}
          >
            <span ref={hintRef} style={rtl ? { unicodeBidi: "plaintext" } : undefined}>
              {ssrHint}
            </span>
            <span
              className={`${s.caret} ms-px inline-block h-[22px] w-px bg-lp-ink/45 motion-safe:animate-caret`}
            />
          </p>
          <button
            type="submit"
            /* An even 10px all round (Mostafa, 5 Oct): 44px in the 64px phone field, 56px in the 76px one, end-2.5. */
            /* The composer's send: an up arrow in a square, named for screen readers by the old Start label. */
            aria-label={going ? copy.going : copy.cta}
            /* Inactive until something is typed (Mostafa, 15 Dec): a pale square that cannot be pressed. */
            disabled={!entry && !going}
            className="absolute bottom-2.5 end-2.5 grid size-11 place-items-center rounded-control bg-lp-ink text-white transition-colors hover:bg-lp-ink/85 disabled:cursor-not-allowed disabled:bg-lp-ink/12 disabled:text-lp-ink/35 sm:bottom-3 sm:end-3 sm:size-10"
          >
            {going ? (
              <Moon working size={17} className="text-white" />
            ) : (
              <ArrowUp size={18} weight="bold" />
            )}
          </button>
        </div>
        {card && chat && (
          /* The signed-in card (CORE-535): who this browser is signed in as, and Continue chat, in the field's own
             slot so nothing moves. ltr like the input: the store is a URL. */
          <div
            aria-live="polite"
            dir="ltr"
            className="absolute inset-0 flex items-center gap-3 rounded-field ps-3 pe-2.5 sm:ps-4"
          >
            <span
              aria-hidden
              className="grid size-10 flex-none place-items-center rounded-full bg-lp-ink/6 text-[17px] font-semibold uppercase text-lp-ink sm:size-12 sm:text-[19px]"
            >
              {store ? store[0] : <Globe size={19} />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col text-start">
              <bdi className="truncate text-[16px] font-semibold tracking-[-0.01em] text-lp-ink sm:text-[18px]">
                {store ?? brandCopy.signedInPlain}
              </bdi>
              <span className="flex items-center gap-1.5 truncate text-micro text-lp-ink/60">
                <span
                  aria-hidden
                  className="size-1.5 flex-none rounded-full bg-lp-good"
                />
                <span className="truncate">{brandCopy.ready}</span>
              </span>
            </span>
            <a
              href={continueHref(chat)}
              onClick={onContinue}
              className="inline-flex h-11 flex-none items-center gap-2 whitespace-nowrap rounded-control bg-lp-ink px-4 text-small font-semibold text-white transition-colors hover:bg-lp-ink/85 sm:h-14 sm:px-5"
            >
              {going ? (
                <>
                  <Moon working size={15} className="text-white" />
                  {copy.going}
                </>
              ) : (
                <>
                  {brandCopy.continue}
                  <span aria-hidden className="max-sm:hidden">
                    →
                  </span>
                </>
              )}
            </a>
          </div>
        )}
      </form>
      {/* Every line under the field, in one column over the chips' row (which steps aside): the error or
          "coming soon", the signed-in bar, then, on the hero, the privacy line, so it stays on screen
          below whatever the field says, however many lines that takes. */}
      <div className="absolute inset-x-0 top-[calc(100%+14px)] flex flex-col items-center">
        <p
          id={errorId}
          role="alert"
          className={`flex items-center justify-center gap-2 text-center text-micro ${errorLine ? "mt-1" : ""} ${tone === "paper" ? "text-lp-ink/72" : "text-white/92"}`}
        >
          {invalid && (
            <>
              <span
                aria-hidden
                className="size-1.5 flex-none rounded-full bg-danger"
              />
              {shared.invalid}
            </>
          )}
          {soon && !invalid && (
            <>
              <span
                aria-hidden
                className="size-1.5 flex-none rounded-full bg-brand-400"
              />
              {siteCopy().shared.creatorsSoon}
            </>
          )}
        </p>
        {(asking || signedInLine || freshLine) && chat && (
          /* Under the field: the ask (another store typed), the fresh-code note, or "Not nayomi.com? Start with another store". */
          <div aria-live="polite" className="flex w-full justify-center">
            <div
              className={`inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-micro ${night ? "text-white/70" : "text-lp-ink/60"}`}
            >
              {asking && ask ? (
                <>
                  <span>{brandCopy.askNote(ask)}</span>
                  <span className="flex items-center gap-1">
                    <a
                      href={continueHref(chat)}
                      onClick={onContinue}
                      className={secondaryButton}
                    >
                      {store
                        ? brandCopy.askContinue(store)
                        : brandCopy.continue}
                    </a>
                    <button
                      type="button"
                      onClick={() => void go(chatHref(ask))}
                      className={primaryButton}
                    >
                      {brandCopy.askStart(ask)}
                    </button>
                  </span>
                </>
              ) : fresh ? (
                <>
                  <span>{brandCopy.fresh}</span>
                  <button
                    type="button"
                    onClick={() => startFresh(false)}
                    className={secondaryButton}
                  >
                    {brandCopy.freshCancel}
                  </button>
                </>
              ) : (
                <>
                  <span>
                    {store ? (
                      <bdi>{brandCopy.notYou(store)}</bdi>
                    ) : (
                      brandCopy.notYouPlain
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => startFresh(true)}
                    className={`font-semibold underline decoration-current/30 underline-offset-[3px] transition-colors hover:decoration-current ${night ? "text-white/90" : "text-lp-ink/80"}`}
                  >
                    {brandCopy.anotherStore}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {placement === "hero" && message && (
          <PrivacyNote tone={tone} className="mt-3" />
        )}
      </div>
    </div>
  );
}
