"use client";

// The incident log's body (#18, restructured 2026-12-01): a sidebar that sifts
// (components/log/sift.tsx: the view, its filters, the sort and Watching), the calendar on top of
// the centre, then the cards. The overview (`rail`: the globe, the chart, the companies hit most
// and the sources) sits beside the cards from 1024px; on smaller screens it comes after the whole
// feed, never between posts (the outside review: "the right-side widgets must not interrupt the
// feed after the first three posts").
//
// The Watching list lives in this browser only (lib/watchlist.ts), so the server renders every
// card and the browser narrows them. A chosen day lists the incidents of that day held on this
// page as cards; any of that day's incidents not among them are linked by name.
import { X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { CalendarPanel } from "@/components/log/calendar-panel";
import { command } from "@/components/log/controls";
import { GroupedIncidents } from "@/components/log/globe-panel";
import { IncidentCard } from "@/components/log/incident-card";
import { ChosenCompany, CompanySift } from "@/components/log/company-sift";
import { HoldInView } from "@/components/log/hold-in-view";
import { PlaceChoice, type ChosenPlace } from "@/components/log/place-choice";
import { SiftRow, SiftSidebar } from "@/components/log/sift";
import { dayLabel } from "@/components/bencho-pro/incident-calendar/incident-calendar";
import type { FeedItem } from "@/lib/feed";
import { inPlace, type Days } from "@/lib/incident-log";
import { FIRST, headingFor, inView, pool, toQuery, type Sifting } from "@/lib/sifting";
import { useWatchlist, watchesSubject } from "@/lib/watchlist";

export function LogBody({
  items,
  days,
  rail,
  limit,
  views,
  initial,
  lead,
  now,
}: {
  /** The page's title and its one line of fact, at the head of the centre column. */
  lead?: ReactNode;
  /** Each kind's own list from the API (by tab id), shown in place when chosen. */
  views?: Record<string, FeedItem[]>;
  /** Where the page opens, from its address (lib/sifting.ts; old Feed links land here). */
  initial?: Sifting;
  /** Every incident the page holds, newest first. */
  items: FeedItem[];
  days: Days | null;
  /** The overview: the right column from 1024px, after the feed below that. */
  rail: ReactNode;
  /** How many cards show when no day is chosen. */
  limit: number;
  now?: Date;
}) {
  const [day, setDay] = useState<string | null>(null);
  const [sift, setSift] = useState<Sifting>(initial ?? FIRST);
  // A post's "Show only <company>" (its corner actions) narrows the posts here, and brings the
  // heading into view so the change is seen.
  const siftCompany = useMemo(
    () => (company: string | null) => {
      setSift((s) => ({ ...s, watching: false, company }));
      document
        .getElementById("incidents-title")
        ?.scrollIntoView({ block: "start" });
    },
    [],
  );
  const [shownLimit, setShownLimit] = useState(limit);
  // A place chosen on the globe (#19).
  const [place, setPlace] = useState<ChosenPlace | null>(null);
  const placeChoice = useMemo(() => ({ place, choose: setPlace }), [place]);
  // The address follows the sidebar, so a view can be shared and the back button keeps it.
  useEffect(() => {
    const q = toQuery(sift);
    const next = `${window.location.pathname}${q ? `?${q}` : ""}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [sift]);
  const all = useMemo(() => pool(items, views), [items, views]);
  const list = useWatchlist();
  // The organisations the view names, for its filter (before the organisation itself is chosen).
  const organisations = useMemo(
    () =>
      [...new Set(all.filter((i) => inView({ ...sift, company: null }, i)).map((i) => i.organization).filter(Boolean) as string[])].sort(
        (a, b) => a.localeCompare(b),
      ),
    [all, sift],
  );

  const chosen = useMemo(
    () => days?.days.find((d) => d.date === day) ?? null,
    [days, day],
  );
  const narrowed = Boolean(chosen || place || sift.company || sift.watching || sift.days);
  const shown = useMemo(() => {
    const ids = chosen ? new Set(chosen.incidents.map((i) => String(i.id))) : null;
    const at = place ? new Set(place.ids) : null;
    const company = sift.company?.toLowerCase();
    const since = sift.days ? (now ?? new Date()).getTime() - sift.days * 86_400_000 : null;
    const kept = all.filter(
      (i) =>
        inView(sift, i) &&
        (!ids || ids.has(i.id)) &&
        (!at || at.has(i.id)) &&
        (!since || Date.parse(i.publishedAt) >= since) &&
        (!company || i.organization?.toLowerCase() === company) &&
        // A watched vendor includes its products ("Microsoft" keeps Windows), as the lookup does.
        (!sift.watching || watchesSubject(list, { organization: i.organization, vendor: i.vendor })),
    );
    // Latest: newest first. Trending: the API's own ranking (sources in the last 72 hours), so
    // only what it ranks.
    const rank = new Map((views?.trending ?? []).map((i, n) => [i.id, n]));
    const sorted =
      sift.sort === "trending"
        ? kept.filter((i) => rank.has(i.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
        : kept.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return sorted;
  }, [all, views, sift, chosen, place, list, now]);
  const visible = narrowed ? shown : shown.slice(0, shownLimit);
  const more = narrowed ? 0 : Math.max(0, shown.length - visible.length);
  const elsewhere = chosen
    ? chosen.incidents.filter(
        (i) => !items.some((item) => item.id === String(i.id)),
      )
    : [];

  return (
    <CompanySift.Provider value={siftCompany}>
      <ChosenCompany.Provider value={sift.company}>
      <PlaceChoice.Provider value={placeChoice}>
        {/* Three columns from 1024px: the filters, the calendar and the feed, the overview. Below
        that one column: the calendar, the views row, the feed, then the overview. */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 pt-2 lg:grid-cols-[200px_minmax(0,1fr)_300px] lg:pt-8 xl:grid-cols-[220px_minmax(0,1fr)_340px] xl:gap-x-12">
          {/* No frame (the owner, 2026-11-28: "get rid of the box around the incidents each day
          section"): the heading and the space around it make it a section of its own. */}
          <div
            className="pt-6 lg:col-start-2 lg:row-start-1 lg:pt-0"
            data-slot="calendar-band"
          >
            {lead}
            <CalendarPanel days={days} chosen={day} onChoose={setDay} />
          </div>

          <section
            aria-labelledby="incidents-title"
            className="min-w-0 pt-8 lg:col-start-2 lg:row-start-2"
          >
            <div className="mb-4 lg:hidden">
              <SiftRow sift={sift} onSift={setSift} organisations={organisations} />
            </div>
            <h2
              id="incidents-title"
              tabIndex={-1}
              className="scroll-mt-4 text-[22px] leading-7 font-bold tracking-[-0.01em] text-ink"
            >
              {chosen
                ? `Incidents on ${dayLabel(chosen.date)}`
                : place
                  ? `Incidents at organisations based in ${inPlace(place.name)}`
                  : headingFor(sift)}
            </h2>
            {!chosen && !place && (sift.view === "research" || sift.sort === "trending") && (
              <p className="mt-1 text-[14px] leading-5 text-ink-2">
                {sift.sort === "trending"
                  ? "Ranked by how many independent sources covered each in the last 72 hours."
                  : "Security research and analysis: how attacks work, not incidents at a named organisation."}
              </p>
            )}
            {(chosen || sift.company || place) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {place && (
                  <Chip onClear={() => setPlace(null)} clear="show every place">
                    {place.name}
                  </Chip>
                )}
                {chosen && (
                  <Chip onClear={() => setDay(null)} clear="show every day">
                    {dayLabel(chosen.date)}
                  </Chip>
                )}
                {sift.company && (
                  <Chip
                    onClear={() => setSift({ ...sift, company: null })}
                    clear="show every company"
                  >
                    {sift.company}
                  </Chip>
                )}
              </div>
            )}
            <Cards items={visible} now={now} label="Incidents" />
            {visible.length === 0 && (
              <Nothing
                watching={sift.watching}
                day={chosen?.date ?? null}
                known={list.length}
              />
            )}
            {elsewhere.length > 0 && (
              // A compact line, not a panel: the day's other incidents, further back in the log.
              <div className="mt-4 text-[14px] leading-5">
                <p className="text-ink-3">
                  Also recorded that day, further back in the log:
                </p>
                <GroupedIncidents items={elsewhere} />
              </div>
            )}
            {more > 0 && (
              <p className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setShownLimit((n) => n + limit)}
                  className={command}
                >
                  Show {Math.min(limit, more)} more
                </button>
              </p>
            )}
          </section>

          {/* The overview holds in view like the sidebar (the owner: "the left side column stays
          but the right doesn't"); see components/log/hold-in-view.tsx. Below 1024px it follows
          the whole feed. */}
          <HoldInView
            slot="rail"
            className="pt-12 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:pt-0"
          >
            {rail}
          </HoldInView>

          {/* The sidebar: the filters and Watching, and nothing else. It stays in view while the
          cards scroll on a desktop; below 1024px it is the row above the cards. */}
          <HoldInView
            slot="sidebar"
            className="max-lg:hidden lg:col-start-1 lg:row-span-2 lg:row-start-1"
          >
            <SiftSidebar sift={sift} onSift={setSift} organisations={organisations} />
          </HoldInView>
        </div>
      </PlaceChoice.Provider>
      </ChosenCompany.Provider>
    </CompanySift.Provider>
  );
}

function Chip({
  children,
  onClear,
  clear,
}: {
  children: ReactNode;
  onClear: () => void;
  clear: string;
}) {
  return (
    <button
      type="button"
      onClick={onClear}
      className={command}
    >
      {children}
      <X aria-hidden className="size-3.5" strokeWidth={2} />
      <span className="sr-only">: {clear}</span>
    </button>
  );
}

function Cards({
  items,
  now,
  label,
}: {
  items: FeedItem[];
  now?: Date;
  label: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className="mt-6 flex flex-col gap-14">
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
    <div className="mt-4 py-6">
      <p className="text-[16px] leading-[22px] font-bold text-ink">{title}</p>
      <p className="mt-2 max-w-[52ch] text-[15px] leading-[22px] text-ink-2">
        {text}
      </p>
    </div>
  );
}
