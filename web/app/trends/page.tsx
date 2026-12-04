// Trends (#23): the globe, the calendar, the exploited-flaws chart and the companies hit most,
// moved here from the first page (components/trends/trends-view.tsx).
import { connection } from "next/server";
import { Suspense } from "react";

import { SourceStatus } from "@/components/ingestion-status";
import { AppShell } from "@/components/shell/app-shell";
import { TrendsView } from "@/components/trends/trends-view";
import { getDays, getPlaces } from "@/lib/api";
import { PERIODS } from "@/lib/incident-log";
import { loadCompaniesByPeriod, loadWidgetFigures } from "@/lib/widgets";

export const metadata = { title: "Trends · Compromised" };

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

export default function Trends() {
  return (
    <AppShell current="trends">
      {/* the page's name and a plain line while the figures load, never a blank sheet */}
      <Suspense
        fallback={
          <div aria-busy="true" className="flex min-h-[60vh] flex-col gap-3">
            <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">Trends</h1>
            <p className="text-[0.9375rem] leading-[1.375rem] text-ink-3">Counting the log&rsquo;s incidents…</p>
          </div>
        }
      >
        <TrendsData />
      </Suspense>
    </AppShell>
  );
}

async function TrendsData() {
  await connection();
  const [places, days, widgets, companies] = await Promise.all([
    orNull(getPlaces(Math.max(...PERIODS))),
    orNull(getDays(364)),
    loadWidgetFigures(),
    loadCompaniesByPeriod(),
  ]);
  return (
    <TrendsView
      places={places}
      days={days}
      frequency={widgets.frequency}
      frequencyBasis={widgets.frequencyBasis}
      companies={companies}
      sources={
        <Suspense fallback={<p className="text-[0.8125rem] text-ink-3">Loading sources…</p>}>
          <SourceStatus />
        </Suspense>
      }
    />
  );
}
