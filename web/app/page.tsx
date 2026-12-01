// The first page is the incident log (#18): the globe, the calendar and the exploited-flaws
// chart first, then the latest incidents as cards. Since #19 it is the only feed: its sidebar
// sifts by category (`?tab=`), shows Research and Trending in place and the reader's Watching
// list (`?watching=1`); old /feed addresses redirect here with their query. Everything from the
// API is rendered as React text, never as HTML.
// Next.js 16 runs with cacheComponents, so the data-fetching parts sit inside <Suspense>.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, ViewTransition } from "react";

import { HomeSkeleton } from "@/components/bencho-pro/home-skeleton";
import { IngestionIndicator, SourceStatus } from "@/components/ingestion-status";
import { LogView, LOG_HOLD } from "@/components/log/log-view";
import { SIFT_TABS } from "@/components/log/sift-tabs";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getDays, getPlaces, listEvents, type EventPage } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { PERIODS } from "@/lib/incident-log";
import { BRAND } from "@/lib/brand";
import { withLogo } from "@/lib/logos";
import { loadCompaniesByPeriod, loadWidgetFigures } from "@/lib/widgets";

// The brand's social image, for the first page only (app/brand-image/route.tsx).
export const metadata: Metadata = {
  openGraph: {
    images: [{ url: "/brand-image", width: 1200, height: 630, alt: `${BRAND.name}: ${BRAND.tagline}` }],
  },
  twitter: { card: "summary_large_image", images: ["/brand-image"] },
};

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <SiteHeader
        current="featured"
      />
      <main className="mx-auto max-w-[1600px] px-4 pb-16 sm:px-6 lg:px-10">
        {/* The skeleton fades out as the content fades in (a Suspense reveal). */}
        <Suspense
          fallback={
            <ViewTransition exit="auto" default="none">
              <HomeSkeleton />
            </ViewTransition>
          }
        >
          <ViewTransition enter="auto" default="none">
            <IncidentLog searchParams={searchParams} />
          </ViewTransition>
        </Suspense>
      </main>
      <SiteFooter status={
        <Suspense fallback={null}>
            <IngestionIndicator />
          </Suspense>
      } />
    </>
  );
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

async function IncidentLog({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  // Always the latest incidents, read per request.
  await connection();
  const { tab, watching, company } = await searchParams;
  // Started before the events are awaited, so they all load side by side; none of them throws.
  // The globe loads its longest period once and narrows it in the browser.
  const figures = Promise.all([
    orNull(getPlaces(Math.max(...PERIODS))),
    orNull(getDays(364)),
    loadWidgetFigures(),
    loadCompaniesByPeriod(),
    // Every kind is the API's own list (#19: an attacker claim nobody else reported is in
    // Ransomware but never in All, so the kinds cannot be cut from All), shown in place.
    // (48 each: two "Show more" steps, without making the page heavy to hydrate.)
    Promise.all(SIFT_TABS.map((tab) => orNull(listEvents(tab, undefined, 48)))),
  ]);
  let page: EventPage;
  try {
    page = await listEvents(DEFAULT_TAB, undefined, LOG_HOLD);
  } catch {
    return (
      <p className="py-12 text-[15px] text-ink-2">
        Incidents could not be loaded. Please try again in a minute.
      </p>
    );
  }
  const [places, days, widgets, companies, lists] = await figures;
  const asItems = (p: EventPage | null) => (p?.events ?? []).map(toFeedItem).map(withLogo);
  const views = Object.fromEntries(SIFT_TABS.map((tab, i) => [tab, asItems(lists[i])]));

  return (
    <LogView
      items={page.events.map(toFeedItem).map(withLogo)}
      places={places}
      days={days}
      frequency={widgets.frequency}
      recentlyExploited={widgets.recentlyExploited}
      mostReported={companies}
      views={views}
      initial={{
        kind: typeof tab === "string" ? tab : "all",
        watching: watching === "1",
        company: typeof company === "string" && company.length <= 120 ? company : null,
      }}
      sourceStatus={
        <Suspense fallback={<p className="text-[13px] text-ink-3">Loading sources…</p>}>
          <SourceStatus />
        </Suspense>
      }
    />
  );
}
