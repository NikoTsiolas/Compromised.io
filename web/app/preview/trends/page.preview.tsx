// Design preview with SAMPLE DATA: Trends (#23), the instruments that left the first page, filled
// with invented values under the same banner. Built only with the preview (next.config.ts).
import type { Metadata } from "next";

import { SourceList } from "@/components/ingestion-status";
import { AppShell } from "@/components/shell/app-shell";
import { TrendsView } from "@/components/trends/trends-view";

import { SampleBanner } from "../sample-banner";
import { SAMPLE_NOW } from "../sample-events";
import { SAMPLE_DAYS, SAMPLE_PLACES } from "../sample-log";
import { SAMPLE_COMPANIES, SAMPLE_FREQUENCY, SAMPLE_STATUS } from "../sample-widgets";

export const metadata: Metadata = {
  title: "Sample data preview: Trends · Compromised",
  robots: { index: false, follow: false },
};

export default function SampleTrends() {
  return (
    <>
      <SampleBanner />
      <AppShell current="trends">
        <TrendsView
          places={SAMPLE_PLACES}
          days={SAMPLE_DAYS}
          frequency={SAMPLE_FREQUENCY}
          companies={SAMPLE_COMPANIES}
          sources={<SourceList status={SAMPLE_STATUS} now={SAMPLE_NOW} />}
        />
      </AppShell>
    </>
  );
}
