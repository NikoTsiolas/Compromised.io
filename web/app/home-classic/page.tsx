// The Home that was live before the prototype of 2026-12-03, kept reachable here while the owner
// compares the two; delete this route once he picks. The first page (#23): the featured incident, Latest beside it, then rows of cards by theme, in
// the site's shell (components/shell/app-shell.tsx). The incident log's globe, calendar and charts
// moved to /trends; its filters became the menu's themes and /everything; old addresses
// (`/?tab=`, `/?watching=1`, `/feed`) redirect to their new places (next.config.ts). Everything
// from the API is rendered as React text, never as HTML.
// Next.js 16 runs with cacheComponents, so the data-fetching parts sit inside <Suspense>.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, ViewTransition } from "react";

import { HomeSkeleton } from "@/components/bencho-pro/home-skeleton";
import { NewEventsBar } from "@/components/bencho-pro/new-events-bar";
import { MarkSeen } from "@/components/bencho-pro/text-fade/arrival-fade";
import { HomeView } from "@/components/home/home-view";
import { YourHome, type YourHomeData } from "@/components/home/your-home";
import { accountApi, currentSession, type Service } from "@/lib/account";
import { IngestionIndicator } from "@/components/ingestion-status";
import { AppShell } from "@/components/shell/app-shell";
import { listEvents, type EventPage } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { leadSteps, pickLead } from "@/lib/your-home";

// The brand's social image, for the first page only (app/brand-image/route.tsx).
export const metadata: Metadata = {
  title: "Home (before) · Compromised",
  robots: { index: false },
  openGraph: {
    images: [{ url: "/brand-image", width: 1200, height: 630, alt: `${BRAND.name}: ${BRAND.tagline}` }],
  },
  twitter: { card: "summary_large_image", images: ["/brand-image"] },
};

/** The kinds' own lists the first page's rows read. */
const ROW_TABS = ["update-now", "under-attack"] as const;

export default function ClassicHome() {
  return (
    <AppShell
      current="home"
      status={
        <Suspense fallback={null}>
          <IngestionIndicator />
        </Suspense>
      }
    >
      {/* The skeleton fades out as the content fades in (a Suspense reveal). */}
      <Suspense
        fallback={
          <ViewTransition exit="auto" default="none">
            <HomeSkeleton />
          </ViewTransition>
        }
      >
        <ViewTransition enter="auto" default="none">
          <FirstPage />
        </ViewTransition>
      </Suspense>
    </AppShell>
  );
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

/** What Home's top part needs for a signed-in reader (v1 layouts, #29): their services, the
 * incidents touching them (each with its reasons), the one that most asks something of them and
 * its steps, and the display name they chose. Null when signed out or it cannot be read: the
 * browser's own list then drives that part (components/home/your-home.tsx). Never cached. */
async function yours(): Promise<YourHomeData | null> {
  const session = await currentSession();
  if (!session) return null;
  const [me, services, feed, progress] = await Promise.all([
    orNull(accountApi("/v1/account", { session })),
    orNull(accountApi("/v1/account/services", { session })),
    orNull(accountApi("/v1/account/feed", { session })),
    orNull(accountApi("/v1/account/progress", { session })),
  ]);
  if (me?.status !== 200 || services?.status !== 200) return null;
  const items = feed?.status === 200 ? (feed.body as EventPage).events.map(toFeedItem).map(withLogo) : [];
  // an incident the reader started and has not finished comes before one they have not touched
  type Started = { services: { incidents: { id: number; handled: boolean }[] }[] };
  const started = progress?.status === 200 ? (progress.body as Started).services.flatMap((p) => p.incidents).filter((i) => !i.handled) : [];
  const lead = items.find((i) => started.some((s) => String(s.id) === i.id)) ?? pickLead(items);
  return {
    services: (services.body as { services: Service[] }).services.map((s) => s.name),
    levels: Object.fromEntries((services.body as { services: Service[] }).services.map((s) => [s.name, s.level ?? null])),
    items,
    lead: lead ? await leadSteps(lead.id, session) : null,
    displayName: (me.body as { display_name?: string | null }).display_name ?? null,
  };
}

async function FirstPage() {
  // Always the latest incidents, read per request.
  await connection();
  const lists = Promise.all(ROW_TABS.map((tab) => orNull(listEvents(tab, undefined, 24))));
  const curated = yours();
  let page: EventPage;
  try {
    page = await listEvents(DEFAULT_TAB, undefined, 60);
  } catch {
    return (
      <p className="py-12 text-[0.9375rem] text-ink-2">
        Incidents could not be loaded. Please try again in a minute.
      </p>
    );
  }
  const asItems = (p: EventPage | null) => (p?.events ?? []).map(toFeedItem).map(withLogo);
  const items = asItems(page);
  const loaded = await lists;
  const views = Object.fromEntries(ROW_TABS.map((tab, i) => [tab, asItems(loaded[i])]));
  const newest = items[0];
  const mine = await curated;
  return (
    <>
      <MarkSeen ids={items.map((i) => i.id)} />
      <NewEventsBar
        key={newest?.id ?? "none"}
        newestId={newest?.id ?? null}
        newestPublishedAt={newest?.publishedAt ?? null}
        quietLine={false}
      />
      {/* the reader's services and what asks something of them, then everything else; an
          incident already shown up there is not shown again below */}
      <YourHome signedIn={mine} />
      <HomeView items={items} views={views} exclude={mine ? mine.items.slice(0, 7).map((i) => i.id) : []} />
    </>
  );
}
