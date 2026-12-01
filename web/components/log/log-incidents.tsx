"use client";

// The incident log's body (#18): a sidebar that sifts (components/log/sift.tsx), the calendar on
// top of the centre, then the cards, narrowed by the day chosen on the calendar and by the
// sidebar (a kind of incident, Watching, or one company). Search is the masthead's. The globe and the chart (`rail`) sit beside the cards from 1024px; on
// smaller screens they come after the first three cards, so a phone reaches an incident within
// about a screen and still meets the instruments early. The organisations most reported and the
// sources' status sit in a left column from 1024px.
//
// The Watching list lives in this browser only (lib/watchlist.ts), so the server renders every
// card and the browser narrows them. A chosen day lists the incidents of that day held on this
// page as cards; any of that day's incidents not among them are linked by name.
import { X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { CalendarPanel } from "@/components/log/calendar-panel";
import { GroupedIncidents } from "@/components/log/globe-panel";
import { IncidentCard } from "@/components/log/incident-card";
import { CompanySift } from "@/components/log/company-sift";
import { HoldInView } from "@/components/log/hold-in-view";
import { PlaceChoice, type ChosenPlace } from "@/components/log/place-choice";
import {
  KINDS,
  SiftRow,
  SiftSidebar,
  type Sifting,
} from "@/components/log/sift";
import type { CompaniesByPeriod } from "@/components/bencho-pro/company-race/periods";
import { dayLabel } from "@/components/bencho-pro/incident-calendar/incident-calendar";
import type { FeedItem } from "@/lib/feed";
import { inPlace, type Days } from "@/lib/incident-log";
import { useWatchlist, watchesSubject } from "@/lib/watchlist";

/** Cards before the rail on phones and tablets. */
const BEFORE_RAIL = 3;

export function LogBody({
  items,
  days,
  rail,
  companies,
  sources,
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
  /** Where the page opens, from its address (`?tab=`, `?watching=1`, `?company=`; old Feed
   * links land here). */
  initial?: { kind: string; watching: boolean; company?: string | null };
  /** The companies named most, per period (GET /v1/widgets/most-reported?days=). */
  companies: CompaniesByPeriod;
  /** The sources' status list (components/ingestion-status.tsx). */
  sources: ReactNode;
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
  const [sift, setSift] = useState<Sifting>({
    kind:
      initial && KINDS.some((k) => k.id === initial.kind)
        ? initial.kind
        : "all",
    watching: initial?.watching ?? false,
    company: initial?.company ?? null,
  });
  // A post's "Show only <company>" (its corner actions) narrows the posts here, and brings the
  // heading into view so the change is seen.
  const siftCompany = useMemo(
    () => (company: string) => {
      setSift({ kind: "all", watching: false, company });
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
    const q = new URLSearchParams(window.location.search);
    q.delete("tab");
    q.delete("watching");
    q.delete("company");
    if (sift.kind !== "all") q.set("tab", sift.kind);
    if (sift.watching) q.set("watching", "1");
    if (sift.company) q.set("company", sift.company);
    const next = `${window.location.pathname}${q.size ? `?${q}` : ""}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [sift.kind, sift.watching, sift.company]);
  // A kind is the API's own list for it (the sample preview, which has none, cuts its list).
  const own = sift.kind !== "all" && Boolean(views?.[sift.kind]);
  const base = own ? views![sift.kind] : items;
  const list = useWatchlist();

  const chosen = useMemo(
    () => days?.days.find((d) => d.date === day) ?? null,
    [days, day],
  );
  const narrowed = Boolean(
    chosen ||
    place ||
    sift.company ||
    sift.watching ||
    (sift.kind !== "all" && !own),
  );
  const shown = useMemo(() => {
    const ids = chosen
      ? new Set(chosen.incidents.map((i) => String(i.id)))
      : null;
    const at = place ? new Set(place.ids) : null;
    const company = sift.company?.toLowerCase();
    const kept = base.filter(
      (i) =>
        (!ids || ids.has(i.id)) &&
        (!at || at.has(i.id)) &&
        (sift.kind === "all" || own || (i.tabs ?? []).includes(sift.kind)) &&
        (!company || i.organization?.toLowerCase() === company) &&
        // A watched vendor includes its products ("Microsoft" keeps Windows), as the lookup does.
        (!sift.watching ||
          watchesSubject(list, {
            organization: i.organization,
            vendor: i.vendor,
          })),
    );
    return narrowed ? kept : kept.slice(0, shownLimit);
  }, [base, own, chosen, place, sift, list, shownLimit, narrowed]);
  const more = narrowed ? 0 : Math.max(0, base.length - shown.length);
  const elsewhere = chosen
    ? chosen.incidents.filter(
        (i) => !items.some((item) => item.id === String(i.id)),
      )
    : [];
  const first = shown.slice(0, BEFORE_RAIL);
  const rest = shown.slice(BEFORE_RAIL);

  return (
    <CompanySift.Provider value={siftCompany}>
      <PlaceChoice.Provider value={placeChoice}>
        {/* Three columns from 1024px (the owner, 2026-11-28: "the incidents each day should be above
      the main feed, thin but not too thin. And also the companies hacked and the sources should
      still be on the left"); below that one column: the calendar, the first incidents, the
      globe and the chart, the rest of the incidents, then the left column's widgets. */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 pt-2 lg:grid-cols-[220px_minmax(0,1fr)_300px] lg:pt-8 xl:grid-cols-[240px_minmax(0,1fr)_340px] xl:gap-x-10">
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
            <h2
              id="incidents-title"
              tabIndex={-1}
              className="scroll-mt-4 text-[20px] leading-6 font-bold tracking-[-0.01em] text-ink"
            >
              {place && !chosen
                ? `Incidents at organisations based in ${inPlace(place.name)}`
                : heading(sift, chosen?.date ?? null)}
            </h2>
            {own && (sift.kind === "research" || sift.kind === "trending") && (
              <p className="mt-1 text-[14px] leading-5 text-ink-2">
                {sift.kind === "trending"
                  ? "Ranked by how many independent sources covered each event in the last 72 hours."
                  : "Security research and analysis: how attacks work, not incidents at a named organisation."}
              </p>
            )}
            <div className="mt-3 lg:hidden">
              <SiftRow sift={sift} onSift={setSift} />
            </div>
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
            <Cards items={first} now={now} label="Incidents" />
            {shown.length === 0 && (
              <Nothing
                watching={sift.watching}
                day={chosen?.date ?? null}
                known={list.length}
              />
            )}
          </section>

          {/* The right column holds in view like the sidebar (the owner: "the left side column stays
          but the right doesn't"); see components/log/hold-in-view.tsx. */}
          <HoldInView
            slot="rail"
            className="lg:col-start-3 lg:row-span-3 lg:row-start-1"
          >
            {rail}
          </HoldInView>

          <section
            aria-label="More incidents"
            className="min-w-0 lg:col-start-2 lg:row-start-3"
          >
            {rest.length > 0 && (
              <div className="pt-8">
                <Cards items={rest} now={now} label="More incidents" />
              </div>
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
              <p className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setShownLimit((n) => n + limit)}
                  className="inline-flex h-10 items-center rounded-full border border-rule px-5 text-[14px] font-medium text-ink transition-colors duration-(--motion-fast) hover:border-ink"
                >
                  Show {Math.min(limit, more)} more
                </button>
              </p>
            )}
          </section>

          {/* The sidebar: sifting, the companies hit most and the sources. It stays in view while
          the cards scroll on a desktop; below 1024px the kinds are the row above the cards and
          the companies and sources come after the incidents. */}
          <HoldInView
            slot="sidebar"
            className="pt-6 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:pt-0"
          >
            <SiftSidebar
              rule={days?.rule}
              sift={sift}
              onSift={setSift}
              companies={companies}
              sources={sources}
            />
          </HoldInView>
        </div>
      </PlaceChoice.Provider>
    </CompanySift.Provider>
  );
}

function heading(sift: Sifting, day: string | null): string {
  if (day) return `Incidents on ${dayLabel(day)}`;
  if (sift.company) return `Incidents at ${sift.company}`;
  if (sift.watching) return "Incidents you watch";
  const kind = KINDS.find((k) => k.id === sift.kind);
  return kind && kind.id !== "all" ? kind.label : "Latest incidents";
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
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink px-3.5 text-[14px] font-medium text-ink transition-colors duration-(--motion-fast) hover:bg-surface"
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
    <ul aria-label={label} className="mt-5 flex flex-col gap-12">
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
      <p className="text-[17px] leading-[22px] font-bold text-ink">{title}</p>
      <p className="mt-2 max-w-[52ch] text-[15px] leading-[22px] text-ink-2">
        {text}
      </p>
    </div>
  );
}
