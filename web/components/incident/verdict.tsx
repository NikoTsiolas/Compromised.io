// The verdict line (v1 layouts, #29, direction D1): one plain answer for a customer of the
// affected organisation, across the page's full width between rules. The owner turned down the
// mocks' tinted verdict band on 2026-12-02 ("no ai vibe coded shit like the background hue
// colros"), so the level is carried by size and weight, a small solid mark and a 3px rule in the
// level's hue, and the word itself; nothing is filled behind the text.
//
// It is about customers in general, never about this reader, and says so with the API's caution;
// one written with a model carries the AI label. "Not enough known yet" is a verdict too, drawn
// in ink with an outlined mark, because most incidents start there.
import type { Verdict as VerdictData } from "@/lib/api";
import { VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";
import { AiTag } from "@/components/incident/steps";

/** The verdict's own words: its mark and level, the reason, and one short caution line. The
 * page's top band (event-view.tsx) carries the rule above it in the level's hue. */
export function Verdict({ verdict, customersOf }: { verdict: VerdictData; customersOf: string | null; reports?: number }) {
  const shown = VERDICT[verdict.level] ?? VERDICT.not_enough_known;
  const Icon = shown.icon;
  const unknown = verdict.level === "not_enough_known";
  return (
    <div className="flex min-w-0 flex-col gap-3" data-slot="verdict-body">
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden
          className={cn(
            "grid size-10 flex-none place-items-center rounded-[10px] sm:size-11",
            unknown ? "border-[1.5px] border-dashed border-ink-3 text-ink-2" : "verdict-mark text-background",
          )}
        >
          <Icon className="size-[22px]" strokeWidth={2} />
        </span>
        <h2 id="verdict-level" className="text-[1.875rem] leading-[2.375rem] font-bold tracking-[-0.025em] text-ink sm:text-[2.5rem] sm:leading-[2.875rem]">
          {verdict.label || shown.label}
        </h2>
      </div>
      <p className="max-w-[56ch] text-[1.125rem] leading-[1.6875rem] font-medium text-ink text-pretty sm:text-[1.25rem] sm:leading-[1.8125rem]" data-slot="verdict-reason">
        {verdict.reason}
      </p>
      <p className="flex items-center gap-2 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="verdict-caution">
        {verdict.ai_assisted && <AiTag />}
        <span data-slot="verdict-for">
          {verdict.ai_assisted ? "AI-assessed" : "Fixed rules"}, for {customersOf ? `customers of ${customersOf}` : "customers"} in general, not about
          you.
        </span>
      </p>
    </div>
  );
}
