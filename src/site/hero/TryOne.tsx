/* The prototype's examples under the hero field ("Try one"): a tap writes the example into the field,
   as if typed, and focuses it. The field takes it from there (lib/field.ts decides who answers). */
import { i18n } from "@heymoon/web-kit/i18n";
import { siteCopy } from "../copy";
import { els } from "../lib/signals";

function fill(text: string) {
  const input = els.heroInput;
  if (!input) return;
  /* React listens for the input event; the native setter makes it see a real change. */
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
}

export function TryOne({ className = "" }: { className?: string }) {
  const copy = siteCopy().shared.tryOne;
  return (
    <div
      dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"}
      className={`flex flex-col items-center gap-2.5 px-4 ${className}`}
    >
      <p className="text-[12px] font-semibold uppercase tracking-[.08em] text-lp-ink/45 rtl:tracking-normal">
        {copy.label}
      </p>
      <ul className="flex max-w-[640px] flex-wrap justify-center gap-2">
        {copy.chips.map((chip) => (
          <li key={chip}>
            <button
              type="button"
              dir="auto"
              onClick={() => fill(chip)}
              className="h-9 rounded-full bg-white/70 px-3.5 text-[13px] font-medium text-lp-ink/80 shadow-[0_0_0_1px_rgba(18,21,27,.1)] transition-colors hover:bg-white hover:text-lp-ink"
            >
              {chip}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
