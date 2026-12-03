// The first page's two control styles, and only these (2026-12-01; Impeccable's critique counted
// eleven): a choice is words in ink-2, the chosen one in ink and underlined, with no fill, pill
// or border; a command (Show more, Open the map, a chip that clears a filter) is a hairline pill.
import { cn } from "@/lib/utils";

export const choice = (on: boolean) =>
  cn(
    "min-h-8 text-left text-[0.9375rem] leading-5 decoration-1 underline-offset-[6px] transition-colors duration-(--motion-fast)",
    on ? "text-ink underline decoration-ink" : "text-ink-2 hover:text-ink",
  );

export const command =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-rule px-4 text-[0.875rem] font-medium text-ink transition-colors duration-(--motion-fast) hover:border-ink";

/** A text field (#24's sign-in and My services): a hairline box, the label above it. Not a
 * third control style: it is where a reader types, and commands stay hairline pills. */
export const field =
  "h-11 w-full min-w-0 rounded-[10px] border border-rule bg-raised px-3.5 text-[1rem] leading-6 text-ink outline-none transition-colors duration-(--motion-fast) placeholder:text-ink-3 hover:border-ink-3 focus-visible:border-ink";

/** The primary button's look: a page's one dark action (after the reference's one primary
 * button). Everything else stays a hairline pill. */
export const primary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[0.9375rem] font-medium text-background transition-[opacity,background-color] duration-(--motion-fast) hover:bg-ink/88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-focus)";
