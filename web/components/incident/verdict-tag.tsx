// A verdict in a list or on a card (v1 layouts, #29): a small solid mark in the level's hue and
// the level's word in ink. The hue never fills behind the word (DESIGN.md, the Verdict Rule).
// "Not enough known yet" is an outlined mark in ink.
import type { VerdictLevel } from "@/lib/api";
import { VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";

export function VerdictTag({ level, label, className }: { level: VerdictLevel; label?: string; className?: string }) {
  const shown = VERDICT[level] ?? VERDICT.not_enough_known;
  const Icon = shown.icon;
  const unknown = level === "not_enough_known";
  return (
    <span className={cn("verdict inline-flex items-center gap-1.5 text-[0.8125rem] leading-[1.125rem] font-medium text-ink", className)} data-level={level} data-slot="verdict-tag">
      <span
        aria-hidden
        className={cn(
          "grid size-[18px] flex-none place-items-center rounded-[5px]",
          unknown ? "border border-dashed border-ink-3 text-ink-3" : "verdict-mark text-background",
        )}
      >
        <Icon className="size-3" strokeWidth={2.5} />
      </span>
      {label ?? shown.label}
    </span>
  );
}
