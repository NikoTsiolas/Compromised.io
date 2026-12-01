// The first page's two control styles, and only these (2026-12-01; Impeccable's critique counted
// eleven): a choice is words in ink-2, the chosen one in ink and underlined, with no fill, pill
// or border; a command (Show more, Open the map, a chip that clears a filter) is a hairline pill.
import { cn } from "@/lib/utils";

export const choice = (on: boolean) =>
  cn(
    "min-h-8 text-left text-[15px] leading-5 decoration-1 underline-offset-[6px] transition-colors duration-(--motion-fast)",
    on ? "text-ink underline decoration-ink" : "text-ink-2 hover:text-ink",
  );

export const command =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-rule px-4 text-[14px] font-medium text-ink transition-colors duration-(--motion-fast) hover:border-ink";
