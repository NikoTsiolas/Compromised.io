"use client";

// The incident log's body (#18): the calendar on top, then the cards, filtered by the day chosen
// on the calendar and by the pills (All, or only the organisations this reader watches). Search
// is the masthead's. The globe and the chart (`rail`) sit beside the cards from 1024px; on
// smaller screens they come after the first three cards, so a phone reaches an incident within
// about a screen and still meets the instruments early. The organisations most reported and the
// sources' status sit in a left column from 1024px.
//
// The Watching list lives in this browser only (lib/watchlist.ts), so the server renders every
// card and the browser narrows them. A chosen day lists the incidents of that day held on this
// page as cards; any of that day's incidents not among them are linked by name.
import { X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { CalendarPanel } from "@/components/log/calendar-panel";
import { IncidentLinks } from "@/components/log/globe-panel";
import { IncidentCard } from "@/components/log/incident-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dayLabel } from "@/components/bencho-pro/incident-calendar/incident-calendar";
import type { FeedItem } from "@/lib/feed";
import { FEED_PATH } from "@/lib/feed-url";
import type { Days } from "@/lib/incident-log";
import { isWatched, useWatchlist } from "@/lib/watchlist";

const pill =
  "h-9 rounded-full px-4 text-[14px] font-medium text-ink-2 hover:bg-surface hover:text-ink aria-pressed:bg-ink aria-pressed:text-background data-[pressed]:bg-ink data-[pressed]:text-background";

/** Cards before the rail on phones and tablets. */
const BEFORE_RAIL = 3;

export function LogBody({
  items,
  days,
  rail,
  left,
  limit,
  now,
}: {
  /** The organisations most reported and the sources' status: the left column from 1024px,
   * after the cards below that. */
  left: ReactNode;
  /** Every incident the page holds, newest first. */
  items: FeedItem[];
  days: Days | null;
  /** The globe, the chart and the newest exploited flaws: the right column from 1024px. */
  rail: ReactNode;
  /** How many cards show when no day is chosen. */
  limit: number;
  now?: Date;
}) {
  const [day, setDay] = useState<string | null>(null);
  const [watching, setWatching] = useState(false);
  const list = useWatchlist();

  const chosen = useMemo(() => days?.days.find((d) => d.date === day) ?? null, [days, day]);
  const shown = useMemo(() => {
    const ids = chosen ? new Set(chosen.incidents.map((i) => String(i.id))) : null;
    const kept = items.filter(
      (i) =>
        (!ids || ids.has(i.id)) &&
        (!watching || (i.organization && isWatched(list, i.organization))),
    );
    return ids ? kept : kept.slice(0, limit);
  }, [items, chosen, watching, list, limit]);
  const elsewhere = chosen
    ? chosen.incidents.filter((i) => !items.some((item) => item.id === String(i.id)))
    : [];
  const first = shown.slice(0, BEFORE_RAIL);
  const rest = shown.slice(BEFORE_RAIL);

  return (
    // Three columns from 1024px (the owner, 2026-11-28: "the incidents each day should be above
    // the main feed, thin but not too thin. And also the companies hacked and the sources should
    // still be on the left"); below that one column: the calendar, the first incidents, the
    // globe and the chart, the rest of the incidents, then the left column's widgets.
    <div className="grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-[240px_minmax(0,1fr)_300px] xl:grid-cols-[260px_minmax(0,1fr)_320px]">
      <div
        className="rounded-[16px] border border-rule p-4 sm:p-5 lg:col-start-2 lg:row-start-1"
        data-slot="calendar-band"
      >
        <CalendarPanel days={days} chosen={day} onChoose={setDay} />
      </div>

      <section
        aria-labelledby="incidents-title"
        className="min-w-0 pt-4 lg:col-start-2 lg:row-start-2"
      >
        <h2
          id="incidents-title"
          tabIndex={-1}
          className="scroll-mt-4 text-[20px] leading-6 font-bold tracking-[-0.01em] text-ink"
        >
          {chosen ? `Incidents on ${dayLabel(chosen.date)}` : "Latest incidents"}
        </h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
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
            {chosen && (
              <button
                type="button"
                onClick={() => setDay(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink px-3.5 text-[14px] font-medium text-ink transition-colors duration-(--motion-fast) hover:bg-surface"
              >
                {dayLabel(chosen.date)}
                <X aria-hidden className="size-3.5" strokeWidth={2} />
                <span className="sr-only">: show every day</span>
              </button>
            )}
          </div>
        </div>
        <Cards items={first} now={now} label="Incidents" />
        {shown.length === 0 && <Nothing watching={watching} day={chosen?.date ?? null} known={list.length} />}
      </section>

      <div className="min-w-0 lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:self-start">{rail}</div>

      <section aria-label="More incidents" className="min-w-0 lg:col-start-2 lg:row-start-3">
        {rest.length > 0 && <Cards items={rest} now={now} label="More incidents" />}
        {elsewhere.length > 0 && (
          <div className="mt-4 rounded-[16px] border border-rule px-5 py-4">
            <p className="text-[14px] leading-5 font-bold text-ink">
              Also recorded that day, further back in the log
            </p>
            <IncidentLinks items={elsewhere} />
          </div>
        )}
        {items.length > 0 && (
          <p className="mt-6 text-center">
            <Link
              href={FEED_PATH}
              className="text-[14px] font-medium text-ink underline decoration-1 underline-offset-4"
            >
              Every incident, by category, in the Feed
            </Link>
          </p>
        )}
      </section>

      <div className="min-w-0 pt-4 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:self-start lg:pt-0">
        {left}
      </div>
    </div>
  );
}

function Cards({ items, now, label }: { items: FeedItem[]; now?: Date; label: string }) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className="mt-4 flex flex-col gap-4">
      {items.map((item) => (
        <li key={item.id} className="flex min-w-0">
          <IncidentCard item={item} now={now} />
        </li>
      ))}
    </ul>
  );
}

function Nothing({
  watching,
  day,
  known,
}: {
  watching: boolean;
  day: string | null;
  known: number;
}) {
  const title = watching
    ? known === 0
      ? "You are not watching any organisation yet"
      : "Nothing about the organisations you watch"
    : day
      ? "No incidents recorded that day"
      : "No incidents yet";
  const text = watching
    ? known === 0
      ? "Press Watch on an incident and every incident about that organisation shows here. The list is kept in this browser only."
      : "None of these incidents names an organisation you watch. They will show here when one does."
    : day
      ? "Choose another day, or show every day."
      : "Incidents appear here as soon as sources report them.";
  return (
    <div className="mt-4 rounded-[16px] border border-rule px-5 py-10">
      <p className="text-[17px] leading-[22px] font-bold text-ink">{title}</p>
      <p className="mt-2 max-w-[52ch] text-[15px] leading-[22px] text-ink-2">{text}</p>
    </div>
  );
}
