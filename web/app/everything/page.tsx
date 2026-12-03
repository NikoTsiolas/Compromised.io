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
import { listEvents, listIncidents } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";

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
  const { sort, company, cursor } = await searchParams;
  const from = typeof cursor === "string" && cursor.length <= 200 ? cursor : undefined;
  const trending = sort === "trending";
  const who = typeof company === "string" && company.length <= 120 ? company : null;
  let items;
  let next: string | null = null;
  let full = false;
  try {
    // Newest first is every incident the log holds; trending stays the feed's own ranking.
    const every = trending ? null : await listIncidents(from, 48);
    full = every !== null;
    const page = every ?? (await listEvents(trending ? "trending" : DEFAULT_TAB, from, 48));
    items = page.events.map(toFeedItem).map(withLogo);
    next = page.next_cursor;
  } catch {
    return <p className="py-12 text-[0.9375rem] text-ink-2">Incidents could not be loaded. Please try again in a minute.</p>;
  }
  if (who) items = items.filter((i) => [i.organization, i.vendor].some((o) => o?.toLowerCase() === who.toLowerCase()));
  const order = trending ? "Ranked by how many independent sources covered each in the last 72 hours." : "Newest first.";
  return (
    <PostGrid
      title={who ? `Everything about ${who}` : "Everything"}
      purpose={`Every incident in our ${full ? "log, whoever it touches, attackers\u2019 own claims included and marked as claims" : "feed, whoever it touches"}. ${order}`}
      items={items}
      lead={!from}
      empty={who ? `Nothing about ${who} yet.` : "Nothing yet. Incidents appear here as soon as sources report them."}
    >
      <nav aria-label="Order" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem] leading-5">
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
      {/* paging through the feed with the API's own cursor (the desktop audit: it stopped at 31) */}
      <PageLinks
        older={next && !who ? `/everything?${new URLSearchParams({ ...(trending ? { sort: "trending" } : {}), cursor: next })}` : null}
        newest={from ? (trending ? "/everything?sort=trending" : "/everything") : null}
      />
    </PostGrid>
  );
}

function PageLinks({ older, newest }: { older: string | null; newest: string | null }) {
  if (!older && !newest) return null;
  return (
    <nav aria-label="More incidents" className="order-last mt-10 flex flex-wrap gap-3" data-slot="paging">
      {newest && (
        <Link href={newest} className={command}>
          Newest first
        </Link>
      )}
      {older && (
        <Link href={older} className={command}>
          Older incidents
        </Link>
      )}
    </nav>
  );
}
