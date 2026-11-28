// The first page is the incident log (#18): the globe, the calendar and the exploited-flaws
// chart first, then the latest incidents as cards. The full feed, with its categories, is at
// /feed. Everything from the API is rendered as React text, never as HTML.
// Next.js 16 runs with cacheComponents, so the data-fetching parts sit inside <Suspense>.
import { connection } from "next/server";
import { Suspense, ViewTransition } from "react";

import { HomeSkeleton } from "@/components/bencho-pro/home-skeleton";
import { IngestionIndicator } from "@/components/ingestion-status";
import { LogView, LOG_LENGTH } from "@/components/log/log-view";
import { SiteHeader } from "@/components/site/site-header";
import { getDays, getExploitedByMonth, getPlaces, listEvents, type EventPage } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { PERIODS } from "@/lib/incident-log";
import { withLogo } from "@/lib/logos";
import { monthFigures } from "@/lib/widgets";

export default function Home() {
  return (
    <>
      <SiteHeader
        current="featured"
        status={
          <Suspense fallback={null}>
            <IngestionIndicator />
          </Suspense>
        }
      />
      <main className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6 lg:px-10">
        {/* The skeleton fades out as the content fades in (a Suspense reveal). */}
        <Suspense
          fallback={
            <ViewTransition exit="auto" default="none">
              <HomeSkeleton />
            </ViewTransition>
          }
        >
          <ViewTransition enter="auto" default="none">
            <IncidentLog />
          </ViewTransition>
        </Suspense>
      </main>
    </>
  );
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

async function IncidentLog() {
  // Always the latest incidents, read per request.
  await connection();
  // Started before the events are awaited, so they all load side by side; none of them throws.
  // The globe loads its longest period once and narrows it in the browser.
  const figures = Promise.all([
    orNull(getPlaces(Math.max(...PERIODS))),
    orNull(getDays()),
    orNull(getExploitedByMonth()),
  ]);
  let page: EventPage;
  try {
    page = await listEvents(DEFAULT_TAB, undefined, LOG_LENGTH);
  } catch {
    return (
      <p className="py-12 text-[15px] text-ink-2">
        Incidents could not be loaded. Please try again in a minute.
      </p>
    );
  }
  const [places, days, history] = await figures;

  return (
    <LogView
      items={page.events.map(toFeedItem).map(withLogo)}
      places={places}
      days={days}
      frequency={monthFigures(history)}
    />
  );
}
