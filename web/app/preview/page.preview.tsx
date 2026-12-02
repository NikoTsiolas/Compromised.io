// Design preview with SAMPLE DATA: the first page (#23) with every field filled (organisation,
// plain-language summary, trust wording, extra sources, CVEs, a source's advice and general
// guidance) populated by invented values. A banner on every screen says so. Built only in
// development or with SAMPLE_PREVIEW=1 (see next.config.ts), never in production.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { HomeView } from "@/components/home/home-view";
import { IngestionBadge } from "@/components/ingestion-status";
import { AppShell } from "@/components/shell/app-shell";
import { withLogo } from "@/lib/logos";

import { SampleBanner } from "./sample-banner";
import { SAMPLE_ITEMS, SAMPLE_NOW } from "./sample-events";
import { SAMPLE_ROLES, SAMPLE_TABS_OF } from "./sample-log";
import { SAMPLE_STATUS } from "./sample-widgets";

export const metadata: Metadata = {
  title: "Sample data preview · Compromised",
  robots: { index: false, follow: false },
};

export default function SamplePreview() {
  return (
    <>
      <SampleBanner />
      <AppShell
        current="home"
        status={
          <IngestionBadge status={SAMPLE_STATUS.status} lastSuccessAt={SAMPLE_STATUS.last_success_at} now={SAMPLE_NOW} />
        }
      >
        <Suspense fallback={null}>
          <SampleHome />
        </Suspense>
      </AppShell>
    </>
  );
}

async function SampleHome() {
  // Rendered per request, like the real first page, so it draws logos when the logo service's
  // client ID is set where it runs (#20), not as it was where it was built.
  await connection();
  const items = SAMPLE_ITEMS.map((item) => ({
    ...item,
    victims: SAMPLE_ROLES[item.id].victims.map((name) => ({
      name,
      publisher: item.publisher,
      evidence: item.headline,
      field: null,
    })),
    products: SAMPLE_ROLES[item.id].products,
    eventType: SAMPLE_ROLES[item.id].type,
    tabs: SAMPLE_TABS_OF[item.id],
  })).map(withLogo);
  return <HomeView items={items} now={SAMPLE_NOW} />;
}
