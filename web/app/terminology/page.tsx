// Terminology (#23): every term the site uses, in plain words. The owner, 2026-12-01: jargon and
// CVE numbers stay visible, each with an explanation, plus a terminology section. The same
// entries (lib/terms.ts) explain a term in place wherever it appears.
import { AppShell } from "@/components/shell/app-shell";
import { TERMS } from "@/lib/terms";

export const metadata = { title: "Terminology · Compromised" };

export default function Terminology() {
  return (
    <AppShell current="terminology">
      <div className="flex max-w-[72ch] flex-col">
        <h1 className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-ink sm:text-[38px] sm:leading-[44px]">
          Terminology
        </h1>
        <p className="mt-2 text-[16px] leading-6 text-ink-2">
          The words security reports use, and the words we use to say how sure a report is, in plain
          language. Wherever one appears on the site, it is explained in place too.
        </p>
        <dl className="mt-10 flex flex-col divide-y divide-rule border-y border-rule">
          {TERMS.map((t) => (
            <div key={t.id} id={t.id} className="grid scroll-mt-6 gap-1 py-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-8">
              <dt className="text-[17px] leading-6 font-bold text-ink">
                {t.term}
                {t.also && <span className="block text-[13px] leading-[18px] font-normal text-ink-3">Also: {t.also.join(", ")}</span>}
              </dt>
              <dd className="text-[16px] leading-[25px] text-ink-2">{t.plain}</dd>
            </div>
          ))}
        </dl>
      </div>
    </AppShell>
  );
}
