// The verdict on an incident's page, in Home's language (2026-12-03, "Yes, other pages"): Home's
// dark pill with its mark and word, then one plain sentence, then one short caution line. No boxed
// icon, no large word, no coloured rule: the mark (red only for Act now) carries the level, with
// the word, never hue alone.
//
// It is about customers in general, never about this reader, and says so with the API's caution;
// one written with a model carries the AI label.
import { VerdictWord } from "@/components/experience/tile";
import { AiTag } from "@/components/incident/steps";
import type { Verdict as VerdictData } from "@/lib/api";
import { VERDICT } from "@/lib/incident";

/** Home's pill alone, for the top of the header (the sentence follows the headline). */
export function VerdictPill({ verdict }: { verdict: VerdictData }) {
  const level = VERDICT[verdict.level] ? verdict.level : "not_enough_known";
  return (
    <>
      <h2 id="verdict-level" className="sr-only">
        {verdict.label || VERDICT[level].label}
      </h2>
      <VerdictWord level={level} />
    </>
  );
}

export function Verdict({ verdict, customersOf }: { verdict: VerdictData; customersOf: string | null; reports?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-2" data-slot="verdict-body">
      <p className="max-w-[52ch] text-[1.125rem] leading-[1.625rem] text-ink-2 text-pretty sm:text-[1.25rem] sm:leading-[1.6875rem]" data-slot="verdict-reason">
        {verdict.reason}
      </p>
      <p className="flex items-center gap-2 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="verdict-caution">
        {verdict.ai_assisted && <AiTag />}
        <span data-slot="verdict-for">
          {verdict.ai_assisted ? "AI-assessed" : "Fixed rules"}, for {customersOf ? `customers of ${customersOf}` : "customers"} in general, not about you.
        </span>
      </p>
    </div>
  );
}
