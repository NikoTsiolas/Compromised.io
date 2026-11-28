"use client";

// The incident log's column of cards (#18): pill filters above (All, or only the organisations
// this reader watches) with search at their right, after the Higgsfield reference the owner
// sent; then one card per incident, newest first. The Watching list lives in this browser only
// (lib/watchlist.ts), so the server renders every card and the browser hides the others.
import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { WatchGate } from "@/components/feed/watching";
import { IncidentCard } from "@/components/log/incident-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { FeedItem } from "@/lib/feed";
import { FEED_PATH } from "@/lib/feed-url";
import { isWatched, useWatchlist } from "@/lib/watchlist";
import { cn } from "@/lib/utils";

const pill =
  "h-9 rounded-full px-4 text-[14px] font-medium text-ink-2 hover:bg-surface hover:text-ink aria-pressed:bg-ink aria-pressed:text-background data-[pressed]:bg-ink data-[pressed]:text-background";

export function LogIncidents({ items, now }: { items: FeedItem[]; now?: Date }) {
  const [watching, setWatching] = useState(false);
  const list = useWatchlist();
  const none = watching && !items.some((i) => i.organization && isWatched(list, i.organization));

  return (
    <>
      <div className="mt-3 flex items-center justify-between gap-3">
        <ToggleGroup
          aria-label="Show"
          value={[watching ? "watching" : "all"]}
          onValueChange={(v: string[]) => v[0] && setWatching(v[0] === "watching")}
          spacing={1}
        >
          <ToggleGroupItem value="all" className={pill}>
            All
          </ToggleGroupItem>
          <ToggleGroupItem value="watching" className={pill}>
            Watching
          </ToggleGroupItem>
        </ToggleGroup>
        <Link
          href="/search"
          aria-label="Find incidents"
          className="grid size-9 place-items-center rounded-full border border-rule text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink"
        >
          <Search aria-hidden className="size-4" strokeWidth={1.75} />
        </Link>
      </div>

      <ul aria-label="Incidents" className="mt-4 flex flex-col gap-4">
        {items.map((item) => (
          <WatchGate key={item.id} active={watching} organization={item.organization}>
            <li className="flex min-w-0">
              <IncidentCard item={item} now={now} />
            </li>
          </WatchGate>
        ))}
      </ul>

      {none && (
        <div className="rounded-[16px] border border-rule px-5 py-10">
          <p className="text-[17px] leading-[22px] font-bold text-ink">
            {list.length === 0
              ? "You are not watching any organisation yet"
              : "Nothing about the organisations you watch"}
          </p>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-[22px] text-ink-2">
            {list.length === 0
              ? "Press Watch on an incident and every incident about that organisation shows here. The list is kept in this browser only."
              : "None of the latest incidents names an organisation you watch. They will show here when one does."}
          </p>
        </div>
      )}

      <p className={cn("mt-6 text-center", items.length === 0 && "hidden")}>
        <Link
          href={FEED_PATH}
          className="text-[14px] font-medium text-ink underline decoration-1 underline-offset-4"
        >
          Every incident, by category, in the Feed
        </Link>
      </p>
    </>
  );
}
