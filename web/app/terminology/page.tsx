// Terminology (#23): every term the site uses, in plain words. The owner, 2026-12-01: jargon and
// CVE numbers stay visible, each with an explanation, plus a terminology section. The same
// entries (lib/terms.ts) explain a term in place wherever it appears.
//
// Since the baseline audit of 2026-12-02 (#15: fifteen rows in a narrow column, the right half of
// the screen empty, no groups): three groups with a row to jump between them, the words in
// reports in two columns, and the words for how sure a report is and the verdicts drawn as the
// cards draw them, so a reader can match what they saw.
import Link from "next/link";

import { VerdictTag } from "@/components/incident/verdict-tag";
import { command } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import type { VerdictLevel } from "@/lib/api";
import { TERMS } from "@/lib/terms";
import { cn } from "@/lib/utils";

export const metadata = { title: "Terminology · Compromised" };

/** The terms for how sure a report is, as the cards show them. */
const SURE = ["confirmed", "reported", "investigating", "attacker-claim", "disputed"];

/** What each verdict level means, from the API's own rules (docs/api-incident-substance.md,
 * section 9). Always about customers in general, never about the reader. */
const VERDICTS: { level: VerdictLevel; plain: string }[] = [
  {
    level: "act_now",
    plain:
      "The most urgent of the four. The reports say passwords, login details, card or bank details were involved, or that attackers are already using a flaw, so customers in general should take the steps soon.",
  },
  {
    level: "worth_checking",
    plain:
      "The reports say personal details were involved, or that a flaw was found in a product, so customers in general should look at the steps when they can.",
  },
  {
    level: "not_enough_known",
    plain: "The reports do not yet say what was involved or who is affected. The level changes as more is reported.",
  },
  {
    level: "no_action",
    plain: "The company says no customer data was involved and only its own files were named.",
  },
];

const H2 = "text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink";

export default function Terminology() {
  const words = TERMS.filter((t) => !SURE.includes(t.id));
  const sure = SURE.map((id) => TERMS.find((t) => t.id === id)).filter((t) => t !== undefined);
  return (
    <AppShell current="terminology">
      <div className="flex flex-col">
        <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
          Terminology
        </h1>
        <p className="mt-2 max-w-[68ch] text-[1rem] leading-6 text-ink-2">
          The words security reports use, the words we use for how sure a report is, and our four verdicts, in plain
          language. Wherever one appears on the site, it is explained in place too.
        </p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
          {[
            ["#words", "Words in reports"],
            ["#how-sure", "How sure a report is"],
            ["#verdicts", "The verdicts"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className={cn(command, "h-11")}>
              {label}
            </Link>
          ))}
        </nav>

        <section aria-labelledby="words" className="mt-12">
          <h2 id="words" className={cn(H2, "scroll-mt-6")}>
            Words in reports
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-x-12 border-t border-rule lg:grid-cols-2">
            {words.map((t) => (
              <div key={t.id} id={t.id} className="flex scroll-mt-6 flex-col gap-1 border-b border-rule py-5">
                <dt className="text-[1.0625rem] leading-6 font-bold text-ink">
                  {t.term}
                  {t.also && (
                    <span className="block text-[0.8125rem] leading-[1.125rem] font-normal text-ink-3">
                      Also: {t.also.join(", ")}
                    </span>
                  )}
                </dt>
                <dd className="max-w-[60ch] text-[1rem] leading-[1.5625rem] text-ink-2">{t.plain}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-14 grid grid-cols-1 gap-x-12 gap-y-14 lg:grid-cols-2">
          <section aria-labelledby="how-sure">
            <h2 id="how-sure" className={cn(H2, "scroll-mt-6")}>
              How sure a report is
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-[1.375rem] text-ink-2">
              Under every headline, in these words. Red is only ever an attacker&rsquo;s claim.
            </p>
            <dl className="mt-4 flex flex-col border-t border-rule">
              {sure.map((t) => (
                <div key={t.id} id={t.id} className="flex scroll-mt-6 flex-col gap-1 border-b border-rule py-5">
                  <dt className={cn("text-[1rem] leading-6 font-bold", t.id === "attacker-claim" ? "text-red-ink" : "text-ink")}>
                    {t.id === "attacker-claim" ? "Claimed by attackers, not confirmed" : t.term}
                  </dt>
                  <dd className="text-[1rem] leading-[1.5625rem] text-ink-2">{t.plain}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[0.9375rem] leading-[1.375rem] text-ink-2">
              The score behind these words is explained in{" "}
              <Link href="/how-we-score" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                How we score
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="verdicts">
            <h2 id="verdicts" className={cn(H2, "scroll-mt-6")}>
              The verdicts
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-[1.375rem] text-ink-2">
              How much an incident asks of a company&rsquo;s customers in general. Never about you.
            </p>
            <dl className="mt-4 flex flex-col border-t border-rule">
              {VERDICTS.map((v) => (
                <div key={v.level} id={`verdict-${v.level}`} className="flex scroll-mt-6 flex-col gap-2 border-b border-rule py-5">
                  <dt>
                    <VerdictTag level={v.level} className="text-[1rem] leading-6" />
                  </dt>
                  <dd className="text-[1rem] leading-[1.5625rem] text-ink-2">{v.plain}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
