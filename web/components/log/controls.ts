// The site's two control styles, and only these, in Home's language since 2026-12-03: a choice is
// words in ink-2, the chosen one in ink and underlined, with no fill or border; a command (Show
// more, Open the map, a chip that clears a filter) is a hairline button with Home's 6px corners;
// the one primary action is Home's dark button.
import { cn } from "@/lib/utils";

export const choice = (on: boolean) =>
  cn(
    "min-h-8 pointer-coarse:min-h-11 text-left text-[0.9375rem] leading-5 decoration-1 underline-offset-[6px] transition-colors duration-(--motion-fast)",
    on ? "text-ink underline decoration-ink" : "text-ink-2 hover:text-ink",
  );

export const command =
  "inline-flex h-10 pointer-coarse:h-11 items-center gap-1.5 rounded-[6px] border border-rule px-4 text-[13.5px] font-semibold text-ink transition-colors duration-(--motion-fast) hover:border-ink";

/** A text field (#24's sign-in and My services): a hairline box, the label above it. Not a
 * third control style: it is where a reader types, and commands stay hairline pills. */
export const field =
  "h-11 w-full min-w-0 rounded-[6px] border border-rule bg-background px-3.5 text-[1rem] leading-6 text-ink outline-none transition-colors duration-(--motion-fast) placeholder:text-ink-3 hover:border-ink-3 focus-visible:border-ink";

/** The primary button's look: a page's one dark action (after the reference's one primary
 * button). Everything else stays a hairline pill. */
export const primary =
  "inline-flex min-h-[42px] pointer-coarse:min-h-11 max-w-full items-center justify-center gap-2 rounded-[6px] py-2 text-center sm:whitespace-nowrap bg-(--c-action) px-[17px] text-[13.5px] font-semibold text-(--c-bg) transition-[opacity,background-color] duration-(--motion-fast) hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-focus)";
