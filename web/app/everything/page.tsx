// Everything (#23): every incident, newest first, or ranked by how many independent sources
// covered it lately (`?sort=trending`), or one organisation's (`?company=`, where a post's "Show
// only" and the old incident log's links lead). The General feed of the owner's principles:
// everything, for a reader who has not chosen services.
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { X } from "lucide-react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { command } from "@/components/log/controls";
import { PostGrid } from "@/components/posts/post-grid";
import { AppShell } from "@/components/shell/app-shell";
import { listEvents } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { cn } from "@/lib/utils";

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
  const { sort, company } = await searchParams;
  const trending = sort === "trending";
  const who = typeof company === "string" && company.length <= 120 ? company : null;
  let items;
  try {
    items = (await listEvents(trending ? "trending" : DEFAULT_TAB, undefined, 100)).events.map(toFeedItem).map(withLogo);
  } catch {
    return <p className="py-12 text-[15px] text-ink-2">Incidents could not be loaded. Please try again in a minute.</p>;
  }
  if (who) items = items.filter((i) => [i.organization, i.vendor].some((o) => o?.toLowerCase() === who.toLowerCase()));
  const order = trending ? "Ranked by how many independent sources covered each in the last 72 hours." : "Newest first.";
  return (
    <PostGrid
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
            aria-current={o.on ? "page" : undefined}
            className={cn("min-h-8 decoration-1 underline-offset-[6px]", o.on ? "text-ink underline" : "text-ink-2 hover:text-ink")}
          >
            {o.label}
          </Link>
        ))}
        {who && (
          <Link href={trending ? "/everything?sort=trending" : "/everything"} className={command}>
            {who}
            <X aria-hidden className="size-3.5" strokeWidth={2} />
            <span className="sr-only">: show every organisation</span>
          </Link>
        )}
      </nav>
    </PostGrid>
  );
}
