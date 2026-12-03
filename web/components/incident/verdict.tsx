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

export function Verdict({ verdict, customersOf, reports }: { verdict: VerdictData; customersOf: string | null; reports: number }) {
  const shown = VERDICT[verdict.level] ?? VERDICT.not_enough_known;
  const Icon = shown.icon;
  const unknown = verdict.level === "not_enough_known";
  return (
    <section
      aria-labelledby="verdict-level"
      data-slot="verdict"
      data-level={verdict.level}
      className="verdict grid grid-cols-1 gap-x-12 gap-y-3 border-t-[3px] border-b border-b-rule pt-5 pb-6 sm:pt-6 sm:pb-7 md:grid-cols-[minmax(240px,auto)_minmax(0,1fr)]"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid size-10 flex-none place-items-center rounded-[10px] sm:mt-1 sm:size-11",
            unknown ? "border-[1.5px] border-dashed border-ink-3 text-ink-2" : "verdict-mark text-background",
          )}
        >
          <Icon className="size-[22px]" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 id="verdict-level" className="text-[30px] leading-[40px] font-bold tracking-[-0.025em] text-ink sm:text-[42px] sm:leading-[48px]">
            {verdict.label || shown.label}
          </h2>
          {customersOf && (
            <p className="text-[14px] leading-5 text-ink-3" data-slot="verdict-for">
              For customers of {customersOf}
            </p>
          )}
        </div>
      </div>
      <div className="min-w-0 md:pt-2">
        <p className="max-w-[60ch] text-[19px] leading-[28px] font-medium text-ink text-pretty sm:text-[22px] sm:leading-[32px]" data-slot="verdict-reason">
          {verdict.reason}
        </p>
        <p className="mt-2.5 flex items-start gap-2 text-[13px] leading-[19px] text-ink-3" data-slot="verdict-caution">
          {verdict.ai_assisted && <AiTag />}
          <span>
            {verdict.caution}
            {verdict.ai_assisted && reports > 0 && ` Written from ${reports} ${reports === 1 ? "report" : "reports"}, within fixed rules.`}
          </span>
        </p>
      </div>
    </section>
  );
}
