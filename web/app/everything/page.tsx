// Everything (#23): every incident, newest first, or ranked by how many independent sources
// covered it lately (`?sort=trending`), or one organisation's (`?company=`, where a post's "Show
// only" and the old incident log's links lead). The General feed of the owner's principles:
// everything, for a reader who has not chosen services.
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { X } from "lucide-react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { choice, command } from "@/components/log/controls";
import { PostGrid } from "@/components/posts/post-grid";
import { AppShell } from "@/components/shell/app-shell";
import { listEvents, type FeedEvent } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";

/** Posts per step of "Show more": a whole number of rows at one to four columns. */
const STEP = 48;
/** With an organisation chosen, the whole log is read, so none of its incidents is missed. */
const WHOLE_LOG = 2000;

/** The first `n` events of one of the API's lists, following its pages; and whether more exist. */
async function firstOf(tab: string, n: number): Promise<{ events: FeedEvent[]; more: boolean }> {
  const events: FeedEvent[] = [];
  let cursor: string | undefined;
  do {
    const page = await listEvents(tab, cursor, 100);
    events.push(...page.events);
    cursor = page.next_cursor ?? undefined;
  } while (cursor && events.length < n);
  return { events, more: Boolean(cursor) || events.length > n };
}

/** Every incident we track, newest first (round 1 desktop audit: Everything stopped at 31 and
 * left out attacker claims). The main list ("all") leaves out claims that only attackers make,
 * which live in the ransomware list, so the two are merged by date; research is background, not
 * an incident, and stays in its theme. */
async function everyIncident(n: number) {
  const [main, claims] = await Promise.all([firstOf(DEFAULT_TAB, n), firstOf("ransomware", n)]);
  const seen = new Set<number>();
  const merged = [...main.events, ...claims.events]
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  return { events: merged.slice(0, n), more: merged.length > n || main.more || claims.more };
}

export const metadata = { title: "Everything · Compromised" };

export default function Everything({ searchParams }: PageProps<"/everything">) {
  return (
    <AppShell current="everything">
      <Suspense fallback={<FeedRowsSkeleton count={2} />}>
        <EverythingList searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function EverythingList({ searchParams }: { searchParams: PageProps<"/everything">["searchParams"] }) {
  await connection();
  const { sort, company, shown: shownParam } = await searchParams;
  const trending = sort === "trending";
  const who = typeof company === "string" && company.length <= 120 ? company : null;
  const asked = Number(typeof shownParam === "string" ? shownParam : STEP);
  const shown = Number.isInteger(asked) && asked >= STEP && asked <= WHOLE_LOG ? asked - (asked % STEP) : STEP;
  let items;
  let more = false;
  try {
    if (trending) {
      items = (await listEvents("trending", undefined, 100)).events.map(toFeedItem).map(withLogo);
    } else {
      const page = await everyIncident(who ? WHOLE_LOG : shown);
      items = page.events.map(toFeedItem).map(withLogo);
      more = !who && page.more;
    }
  } catch {
    return <p className="py-12 text-[15px] text-ink-2">Incidents could not be loaded. Please try again in a minute.</p>;
  }
  if (who) items = items.filter((i) => [i.organization, i.vendor].some((o) => o?.toLowerCase() === who.toLowerCase()));
  const order = trending
    ? "Ranked by how many independent sources covered each in the last 72 hours."
    : "Newest first. Attackers' own claims are included and marked as claims.";
  const moreHref = `/everything?shown=${shown + STEP}`;
  return (
    <PostGrid
      after={
        more ? (
          <div className="mt-14 flex flex-col items-center gap-3 border-t border-rule pt-8" data-slot="more">
            <p className="text-[14px] leading-5 text-ink-3">
              Showing the newest {items.length}. Older incidents follow.
            </p>
            {/* keeps the reader's place: the next posts are added under the ones already read */}
            <Link href={moreHref} replace scroll={false} className={command}>
              Show {STEP} more
            </Link>
          </div>
        ) : items.length > STEP ? (
          <p className="mt-14 border-t border-rule pt-8 text-center text-[14px] leading-5 text-ink-3" data-slot="more">
            That is every incident we track.
          </p>
        ) : null
      }
      title={who ? `Everything about ${who}` : "Everything"}
      purpose={`Every incident we track, whoever it touches. ${order}`}
      items={items}
      empty={who ? `Nothing about ${who} yet.` : "Nothing yet. Incidents appear here as soon as sources report them."}
    >
      <nav aria-label="Order" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] leading-5">
        {[
          { on: !trending, label: "Latest", href: who ? `/everything?company=${encodeURIComponent(who)}` : "/everything" },
          { on: trending, label: "Trending", href: who ? `/everything?sort=trending&company=${encodeURIComponent(who)}` : "/everything?sort=trending" },
        ].map((o) => (
          <Link
            key={o.label}
            href={o.href}
            // a change of order replaces the address rather than adding a step to Back
            replace
            aria-current={o.on ? "page" : undefined}
            className={choice(o.on)}
          >
            {o.label}
          </Link>
        ))}
        {who && (
          <Link href={trending ? "/everything?sort=trending" : "/everything"} replace className={command}>
            {who}
            <X aria-hidden className="size-3.5" strokeWidth={2} />
            <span className="sr-only">: show every organisation</span>
          </Link>
        )}
      </nav>
    </PostGrid>
  );
}
