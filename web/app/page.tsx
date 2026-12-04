// The first page, rebuilt as a screening room (2026-12-03, branch claude/home-rebuild; not picked
// by the owner yet): the globe, the reader's own area and this week's count on the ground, one
// featured incident told large, sideways rows of picture posters, a fix board for picture-less
// updates, then one column (components/experience/). The Home before the prototypes is kept at
// /home-classic. Next.js 16 runs with cacheComponents, so the data-fetching parts sit inside
// <Suspense>.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { HomeExperience, type HomeSignedIn } from "@/components/experience/home-experience";
import { HomeFrame } from "@/components/experience/home-frame";
import { HomeLoading } from "@/components/experience/home-loading";
import { IngestionIndicator } from "@/components/ingestion-status";
import type { PickerName } from "@/components/services/picker";
import { accountApi, currentSession, type Account, type Service } from "@/lib/account";
import { getCatalogNames, getPlaces, listEvents, type EventPage } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { DEFAULT_TAB, toFeedItem, type FeedItem } from "@/lib/feed";
import { resolveLogo, withLogo, WRONG_AT_BRANDFETCH } from "@/lib/logos";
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
      <Suspense fallback={<HomeLoading />}>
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
    logo: resolveLogo(n.logo_key, n.domain, n.name, { compact: i >= 48 }),
  }));
}

/** Each maker's own web address as the log itself gives it: the domain of an incident whose
 * vendor is that maker and whose domain carries the maker's name ("microsoft.com" for
 * Microsoft). Never guessed. */
function makerDomains(items: FeedItem[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const i of items) {
    const v = i.vendor;
    const d = i.domain?.toLowerCase();
    if (!v || !d || WRONG_AT_BRANDFETCH.has(d)) continue;
    if (d.split(".")[0] === v.toLowerCase().replace(/[^a-z0-9]/g, "")) out.set(v, d);
  }
  return out;
}

/** A product with no logo of its own (Brandfetch draws Office and Windows wrongly, so none is
 * asked for) wears its maker's mark, so a row on Home never has a hole where a logo goes. */
function withMakerLogo(item: FeedItem, makers: Map<string, string>): FeedItem {
  if (item.logo || !item.vendor) return item;
  const domain = makers.get(item.vendor);
  const logo = domain ? resolveLogo(null, domain, item.vendor) : null;
  return logo ? { ...item, logo } : item;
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
  const raw = [page, ...rows].flatMap((p) => (p?.events ?? []).map(toFeedItem));
  const makers = makerDomains(raw);
  const asItems = (p: EventPage | null) => (p?.events ?? []).map(toFeedItem).map(withLogo).map((i) => withMakerLogo(i, makers));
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
