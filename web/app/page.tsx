// The first page, as the Home prototype of 2026-12-03 (branch claude/home-experience; not picked
// by the owner yet). The frame after shadcn's sidebar-08 (components/experience/home-frame.tsx),
// three widgets about the reader, one featured incident, then sideways rows of incidents by what to
// do, each with one action (components/experience/). The Home
// before it is kept at /home-classic; reverting this file's commit restores it here.
// Next.js 16 runs with cacheComponents, so the data-fetching parts sit inside <Suspense>.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { HomeSkeleton } from "@/components/bencho-pro/home-skeleton";
import { HomeExperience, type HomeSignedIn } from "@/components/experience/home-experience";
import { HomeFrame } from "@/components/experience/home-frame";
import { IngestionIndicator } from "@/components/ingestion-status";
import type { PickerName } from "@/components/services/picker";
import { accountApi, currentSession, type Account, type Service } from "@/lib/account";
import { getCatalogNames, getPlaces, listEvents, type EventPage } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { resolveLogo, withLogo } from "@/lib/logos";
import { leadSteps, pickLead } from "@/lib/your-home";

export const metadata: Metadata = {
  openGraph: {
    images: [{ url: "/brand-image", width: 1200, height: 630, alt: `${BRAND.name}: ${BRAND.tagline}` }],
  },
  twitter: { card: "summary_large_image", images: ["/brand-image"] },
};

export default function Home() {
  return (
    <HomeFrame
      status={
        <Suspense fallback={null}>
          <IngestionIndicator />
        </Suspense>
      }
    >
      <Suspense fallback={<HomeSkeleton />}>
        <FirstPage />
      </Suspense>
    </HomeFrame>
  );
}

/** The page's own clock, read once per request (after connection()). */
function startOfToday() {
  return new Date().setUTCHours(0, 0, 0, 0);
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);

/** A signed-in reader's services, the incidents touching them and the next steps. Null signed out. */
async function yours(): Promise<HomeSignedIn | null> {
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
    started: started.map((s) => String(s.id)),
    csrf: (me.body as Account).csrf_token,
    services: (services.body as { services: Service[] }).services,
    items,
    lead: lead ? await leadSteps(lead.id, session) : null,
  };
}

/** The API's feed tabs the rows under the hero read, beside the whole log. */
const ROW_TABS = ["update-now", "under-attack", "breaches", "ransomware"] as const;

const STARTERS = ["Google", "Apple", "Microsoft", "Amazon", "WhatsApp", "PayPal", "Netflix", "Instagram"];

/** The names the first box offers as a picker: the catalog's everyday ones first, the ones with a
 * real logo shown before a search. */
async function pickerNames(): Promise<PickerName[]> {
  const catalog = await getCatalogNames().catch(() => ({ names: [] }));
  // the first tiles a new reader sees: one everyday brand each, in this order (my pick,
  // 2026-12-03; the catalog itself lists every Microsoft product before Apple)
  const first = new Map(STARTERS.map((name, i) => [name, i]));
  const ordered = [...catalog.names].sort((a, b) => (first.get(a.name) ?? 99) - (first.get(b.name) ?? 99));
  return ordered.map((n, i) => ({
    key: n.key ?? `name:${n.name.toLowerCase()}`,
    catalogKey: n.key && !n.from_incidents && !n.key.startsWith("log:") ? n.key : null,
    name: n.name,
    aliases: n.aliases,
    logo: i < 48 ? resolveLogo(n.logo_key, null, n.name) : null,
  }));
}

async function FirstPage() {
  await connection();
  const [page, mine, catalog, places, ...rows] = await Promise.all([
    orNull(listEvents(DEFAULT_TAB, undefined, 40)),
    yours(),
    pickerNames(),
    orNull(getPlaces(7)),
    ...ROW_TABS.map((tab) => orNull(listEvents(tab, undefined, 12))),
  ]);
  const asItems = (p: EventPage | null) => (p?.events ?? []).map(toFeedItem).map(withLogo);
  if (!page) {
    return <p className="py-12 text-[0.9375rem] text-ink-2">Incidents could not be loaded. Please try again in a minute.</p>;
  }
  return (
    <HomeExperience
      feed={asItems(page)}
      tabs={Object.fromEntries(ROW_TABS.map((tab, i) => [tab, asItems(rows[i])]))}
      signedIn={mine}
      catalog={catalog}
      week={{ total: places?.total ?? 0, places: (places?.places ?? []).map((p) => ({ lat: p.lat, lon: p.lon, name: p.name, count: p.count })) }}
      now={startOfToday()}
    />
  );
}
