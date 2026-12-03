// The first page (#23), shared by the real page and the sample preview. After the owner's
// reference (the Essos blog layout): the featured incident large, with its headline over the
// picture's foot; Latest beside it; a hairline; then rows of cards by theme, each titled with one
// line saying what it holds. No globe, calendar or charts here: they live on Trends. The owner,
// 2026-12-01: "I'm thinking more of a newsletter feed sort of thing", "beautiful posts, dynamic,
// modern, and using the whole screen".
import { FeaturedPost, LatestList, PostCard } from "@/components/posts/home-posts";
import { RowItem, ThemeRow } from "@/components/posts/theme-row";
import { chooseFeatured } from "@/lib/featured";
import type { FeedItem } from "@/lib/feed";
import { themeById } from "@/lib/nav";
import { pool, wasHit } from "@/lib/sifting";

/** How many rows of Latest beside the featured incident, and cards in a theme's row. */
const LATEST = 5;
const ROW = 9;

export function HomeHeading() {
  return <h1 className="sr-only">Compromised: whether something you use was hit, how sure that is, and what to do</h1>;
}

type Row = { id: string; title: string; purpose: string; href?: string; items: FeedItem[] };

export function HomeView({
  items,
  views,
  yours = null,
  exclude = [],
  now,
  heading = true,
}: {
  /** The API's own list of incidents (all tabs' "all"), newest first. */
  items: FeedItem[];
  /** Each kind's own list from the API, by tab id. */
  views?: Record<string, FeedItem[]>;
  /** A signed-in reader's curated feed (#24: incidents involving their services), newest first;
   * null when signed out or with no services. Its row leads; the general rows follow. */
  yours?: FeedItem[] | null;
  /** Incidents the page already shows above (the reader's own), left out here. */
  exclude?: string[];
  now?: Date;
  /** The page's one h1; Home draws it itself, above the reader's own part, so headings run in
   * order (round 1 phone audit: three h2 came before it). */
  heading?: boolean;
}) {
  const all = pool(items, views).filter((i) => !exclude.includes(i.id));
  const byTab = (tab: string) => (views?.[tab] ?? all.filter((i) => (i.tabs ?? []).includes(tab)));
  const newest = (list: FeedItem[]) =>
    [...list].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const incidents = newest(all.filter((i) => wasHit(i) && (i.tabs ?? ["all"]).includes("all")));
  const featured = chooseFeatured(incidents);
  const latest = incidents.filter((i) => i.id !== featured?.id).slice(0, LATEST);
  const shown = new Set([featured?.id, ...latest.map((i) => i.id)]);

  // Each incident shows once on the page: a row skips what an earlier part already shows.
  const take = (list: FeedItem[]) => {
    const kept = list.filter((i) => !shown.has(i.id)).slice(0, ROW);
    kept.forEach((i) => shown.add(i.id));
    return kept;
  };
  const theme = (id: string) => {
    const t = themeById(id)!;
    return { id, title: t.label, purpose: t.purpose, href: `/t/${id}`, items: take(newest(byTab(t.tab!))) };
  };
  // Only a row of three or more takes the lead; fewer leave the general row in place.
  const mine = yours ? newest(yours).filter((i) => !shown.has(i.id)) : [];
  const rows: Row[] = [
    mine.length >= 3
      ? {
          id: "yours",
          title: "For your services",
          purpose: "Incidents involving the services you chose, newest first.",
          href: "/my-services",
          items: take(mine),
        }
      : {
          // Well-known services and apps: the organisations the catalog knows by their mark.
          id: "popular",
          title: "Affects services people use most",
          purpose: "Incidents at well-known apps, shops and services, newest first.",
          href: "/everything",
          items: take(incidents.filter((i) => i.logo)),
        },
    theme("update-now"),
    theme("being-exploited"),
    // A row is a row of at least three: fewer would leave a hole beside them and nothing to
    // page to (those incidents are still in Latest, Everything and their theme).
  ].filter((r) => r.items.length >= 3);

  return (
    <div className="flex flex-col">
      {heading && <HomeHeading />}
      {featured ? (
        <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)] xl:gap-x-16">
          <FeaturedPost item={featured} now={now} />
          {latest.length > 0 && <LatestList items={latest} now={now} />}
        </div>
      ) : (
        <p className="py-16 text-[16px] leading-6 text-ink-2">No incidents yet. They appear here as soon as sources report them.</p>
      )}
      {rows.length > 0 && <hr className="mt-14 mb-12 border-rule" />}
      <div className="flex flex-col gap-16">
        {rows.map((r) => (
          <ThemeRow key={r.id} id={`row-${r.id}`} title={r.title} purpose={r.purpose} href={r.href}>
            {r.items.map((item) => (
              <RowItem key={item.id}>
                <PostCard item={item} now={now} scope={r.id} />
              </RowItem>
            ))}
          </ThemeRow>
        ))}
      </div>
    </div>
  );
}
