// Design preview with SAMPLE DATA: the incident log (#18) with every field filled (organisation,
// plain-language summary, trust label and score, extra sources, CVEs, action line, places, days
// and the exploited-flaws chart) populated by invented values. A banner on every screen
// says so. Built only in development or with SAMPLE_PREVIEW=1 (see next.config.ts), never in
// production.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { IngestionBadge, SourceList } from "@/components/ingestion-status";
import { LogView } from "@/components/log/log-view";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { withLogo } from "@/lib/logos";

import { SampleBanner } from "./sample-banner";
import { SAMPLE_ITEMS, SAMPLE_NOW } from "./sample-events";
import { SAMPLE_DAYS, SAMPLE_NAMES, SAMPLE_PLACES, SAMPLE_TABS_OF } from "./sample-log";
import {
  SAMPLE_FREQUENCY,
  SAMPLE_COMPANIES,
  SAMPLE_RECENTLY_EXPLOITED,
  SAMPLE_STATUS,
} from "./sample-widgets";

export const metadata: Metadata = {
  title: "Sample data preview · Compromised",
  robots: { index: false, follow: false },
};

export default function SamplePreview() {
  return (
    <>
      <SampleBanner />
      <SiteHeader
        current="featured"
      />
      <main className="mx-auto max-w-[1600px] px-4 pb-16 sm:px-6 lg:px-10">
        <Suspense fallback={null}>
          <SampleLog />
        </Suspense>
      </main>
      <SiteFooter status={
        <IngestionBadge
            status={SAMPLE_STATUS.status}
            lastSuccessAt={SAMPLE_STATUS.last_success_at}
            now={SAMPLE_NOW}
          />
      } />
    </>
  );
}

async function SampleLog() {
  // Rendered per request, like the real first page, so it draws logos when the logo service's
  // client ID is set where it runs (#20), not as it was where it was built.
  await connection();
  return (
    <LogView
      items={SAMPLE_ITEMS.map((item) => ({
        ...item,
        name: SAMPLE_NAMES[item.id],
        tabs: SAMPLE_TABS_OF[item.id],
      })).map(withLogo)}
      places={SAMPLE_PLACES}
      days={SAMPLE_DAYS}
      frequency={SAMPLE_FREQUENCY}
      recentlyExploited={SAMPLE_RECENTLY_EXPLOITED}
      mostReported={SAMPLE_COMPANIES}
      sourceStatus={<SourceList status={SAMPLE_STATUS} now={SAMPLE_NOW} />}
      now={SAMPLE_NOW}
      polling={false}
    />
  );
}
