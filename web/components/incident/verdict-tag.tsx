// A verdict in a list or on a card. Since 2026-12-03 Home's pill on every page: the level's
// mark and its word in white on ink, never hue alone and never a coloured fill behind the word.
import { VerdictMark } from "@/components/experience/tile";
import type { VerdictLevel } from "@/lib/api";
import { VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";

export function VerdictTag({ level, label, className }: { level: VerdictLevel; label?: string; className?: string }) {
  const shown = VERDICT[level] ?? VERDICT.not_enough_known;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-[7px] self-start rounded-[12px] bg-[#0e1117] pr-[11px] pl-[9px] text-[11.5px] leading-none font-semibold text-white dark:ring-1 dark:ring-white/20",
        className,
      )}
      data-level={level}
      data-slot="verdict-tag"
    >
      <VerdictMark level={level} onPill />
      {label ?? shown.label}
    </span>
  );
}
