"use client";

// Companies hit most, in the overview (it left the sidebar on 2026-12-01: the sidebar holds only
// the filters). The owner's race bars (#18: logo, bar, count, the true metric), with one sentence
// saying what each bar counts (the outside review: "Companies hit most says what it counts").
// Choosing a company narrows the posts to it, through the same context a post's "Show only"
// uses, and shows the page's choice as chosen.
import { useContext, useState } from "react";

import { CompanyRace } from "@/components/bencho-pro/company-race/company-race";
import type { CompaniesByPeriod, RacePeriod } from "@/components/bencho-pro/company-race/periods";
import { ChosenCompany, useCompanySift } from "@/components/log/company-sift";

export function Companies({ companies }: { companies: CompaniesByPeriod }) {
  const [period, setPeriod] = useState<RacePeriod>(30);
  const sift = useCompanySift();
  const chosen = useContext(ChosenCompany);
  return (
    <section aria-labelledby="companies-title" className="flex min-w-0 flex-col">
      <h2 id="companies-title" className="text-[0.9375rem] leading-5 font-semibold text-ink">
        Companies hit most
      </h2>
      <p className="mt-1 text-[0.875rem] leading-5 text-ink-2">Incidents in which each was itself hit.</p>
      <div className="mt-2">
        <CompanyRace
          companies={companies}
          period={period}
          onPeriod={setPeriod}
          chosen={chosen}
          onChoose={(company) => sift?.(company)}
        />
      </div>
    </section>
  );
}
