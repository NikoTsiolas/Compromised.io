"use client";

// The globe instrument (#18): where the organisations hit in a period are based. A compact
// globe that opens into a larger map in a dialog, with the list of places beside it. The list is
// the keyboard and screen-reader way in: choosing a place there (or pressing its dot) turns the
// globe to it and lists its incidents. Places come only from structured data (the API's
// /v1/places); incidents with no known location are counted and said to be not placed.
//
// Mobbin references: Vercel's CDN overview (a dotted world beside a plain list of locations
// with figures), Squarespace's visits by country (a sorted location table under the map) and
// sweetgreen's location finder (choosing from the list moves the map).
// (2026-12-01, the owner: "get rid of the fucking pills like the one behind the Open the map":
// "Open the map" and the map's periods are plain text, the chosen period underlined.)
import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { IncidentGlobe } from "@/components/bencho-pro/incident-globe/incident-globe";
import { usePlaceChoice } from "@/components/log/place-choice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { eventPath, hasEventPage } from "@/lib/event";
import {
  DEFAULT_PERIOD,
  inPeriod,
  incidents,
  inPlace,
  PERIODS,
  type IncidentRef,
  type Period,
  type Places,
} from "@/lib/incident-log";
import { cn } from "@/lib/utils";

const UNPLACED = "unplaced";

/** Keyboard focus in the list holds the globe still; a mouse press there does not (it would hold
 * the globe until the reader clicked somewhere else). */
const holdOnKeyboard = (hold: (v: boolean) => void) => ({
  onFocus: (e: React.FocusEvent) => hold((e.target as HTMLElement).matches(":focus-visible")),
  onBlur: () => hold(false),
});

export function GlobePanel({ places }: { places: Places | null }) {
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const view = useMemo(
    () => (places ? inPeriod(places, period) : null),
    [places, period],
  );
  // The compact globe chooses in place (#19): a dot, or a place in the list under it, turns the
  // globe there and narrows the posts beside it. "Open the map" is the full view.
  const shared = usePlaceChoice();
  const [own, setOwn] = useState<string | null>(null);
  const here = shared ? (shared.place?.code ?? null) : own;
  const [paused, setPaused] = useState(false);
  const choose = (code: string) => {
    const p = view?.places.find((x) => x.country === code);
    const next = !p || here === code ? null : p;
    if (shared) {
      shared.choose(
        next
          ? {
              code: next.country,
              name: next.name,
              count: next.count,
              ids: next.incidents.map((i) => String(i.id)),
            }
          : null,
      );
    } else setOwn(next?.country ?? null);
  };

  const openAt = (code: string | null) => {
    setChosen(code);
    setOpen(true);
  };

  return (
    <section
      aria-labelledby="globe-title"
      className="flex w-full min-w-0 flex-col"
    >
      <h2 id="globe-title" className="text-[15px] leading-5 font-bold text-ink">
        Where the organisations hit are based
      </h2>
      <p className="mt-1 max-w-[42ch] text-[14px] leading-5 text-ink-2">
        A dot for each country where organisations hit in the last {period} days
        are based. Bigger dot, more incidents.
      </p>

      {!view ? (
        <p className="mt-6 text-[13px] leading-[18px] text-ink-3">
          The map could not be loaded. Please try again in a minute.
        </p>
      ) : (
        <>
          {/* Drawn at 220 and shown at 180 on phones (in CSS, so nothing moves on load), so the
              first incident is not two screens down. A picture: the list under it is the way in
              for keyboards and screen readers. */}
          <div className="mt-3 self-center">
            <IncidentGlobe
              places={view.places}
              size={220}
              selected={here}
              onSelect={choose}
              reach={18}
              paused={paused}
              className="max-sm:!size-[180px]"
            />
          </div>
          <ol
            className="mt-3 flex flex-col"
            aria-label="Most incidents"
            {...holdOnKeyboard(setPaused)}
          >
            {view.places.slice(0, 3).map((p, i) => (
              // Phones list only the busiest place (and the chosen one); the map lists them all.
              <li
                key={p.country}
                className={
                  i > 0 && p.country !== here ? "max-sm:hidden" : undefined
                }
              >
                <button
                  type="button"
                  aria-pressed={p.country === here}
                  onClick={() => choose(p.country)}
                  className={cn(
                    "flex min-h-9 w-full items-baseline justify-between gap-4 border-t border-rule py-2 text-left text-[14px] leading-5 text-ink underline-offset-4 hover:underline",
                    p.country === here && "font-bold",
                  )}
                >
                  <span>{p.name}</span>
                  <span className="text-[13px] text-ink-2">
                    <span className="font-mono text-xs tabular">{p.count}</span>{" "}
                    {p.count === 1 ? "incident" : "incidents"}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule pt-3">
            <p
              className="text-[13px] leading-[18px] text-ink-3"
              data-slot="unplaced"
            >
              {view.unplaced.length > 0
                ? `${incidents(view.unplaced.length)} not placed: no known location.`
                : view.total === 0
                  ? "No incidents in this period yet."
                  : "Every incident in this period is placed."}
            </p>
            {/* Plain text in the site's link style (the owner: no pill behind it). */}
            <button
              type="button"
              onClick={() => openAt(null)}
              className="text-[13px] leading-[18px] font-medium text-ink underline decoration-rule decoration-1 underline-offset-[3px] hover:decoration-ink"
            >
              Open the map
            </button>
          </div>
          {places?.rule && (
            // What counts (#21), as the API says it.
            <p className="mt-2 text-[12px] leading-4 text-ink-3" data-slot="rule">
              {places.rule}
            </p>
          )}

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-hidden bg-background p-0 sm:max-w-[960px]">
              <MapView
                places={places!}
                period={period}
                onPeriod={(p) => {
                  setPeriod(p);
                  setChosen(null);
                }}
                chosen={chosen}
                onChoose={setChosen}
              />
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  );
}

function MapView({
  places,
  period,
  onPeriod,
  chosen,
  onChoose,
}: {
  places: Places;
  period: Period;
  onPeriod: (p: Period) => void;
  chosen: string | null;
  onChoose: (code: string | null) => void;
}) {
  const view = useMemo(() => inPeriod(places, period), [places, period]);
  // The larger view: the globe fills its column (up to 440px), never wider than the screen.
  const [size, setSize] = useState(340);
  const column = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = column.current;
    if (!el) return;
    const fit = () =>
      setSize(Math.max(240, Math.min(440, Math.floor(el.clientWidth))));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const place = view.places.find((p) => p.country === chosen) ?? null;
  const list: IncidentRef[] =
    chosen === UNPLACED ? view.unplaced : place ? place.incidents : [];
  const listTitle =
    chosen === UNPLACED
      ? "Not placed"
      : place
        ? `Incidents at organisations based in ${inPlace(place.name)}`
        : null;

  return (
    <div className="grid max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-y-auto md:grid-cols-[minmax(0,1fr)_340px] md:grid-rows-1 md:overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-rule p-5 md:border-r md:border-b-0">
        <DialogTitle className="pr-8 text-[18px] leading-6 font-bold text-ink">
          Where the organisations hit are based
        </DialogTitle>
        <DialogDescription className="max-w-[52ch] text-[14px] leading-5 text-ink-2">
          A dot marks the country where an affected organisation is based, from
          its listing or a source&apos;s own record. It never shows where an
          attack came from: that is rarely known. Choose a place to see its
          incidents. Drag to turn the globe.
        </DialogDescription>
        {/* The period as plain text, the chosen one underlined (no pills, as the nav). */}
        <div role="group" aria-label="Period" className="flex gap-4 self-start">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === period}
              onClick={() => onPeriod(p)}
              className={cn(
                "min-h-9 text-[14px] leading-5 text-ink-3 underline-offset-[6px] transition-colors duration-(--motion-fast) hover:text-ink",
                p === period && "font-medium text-ink underline decoration-2",
              )}
            >
              {p} days
            </button>
          ))}
        </div>
        <div ref={column} className="grid flex-1 place-items-center py-2">
          <IncidentGlobe
            key={size}
            places={view.places}
            size={size}
            selected={chosen === UNPLACED ? null : chosen}
            onSelect={(code) => onChoose(code)}
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-col md:overflow-y-auto">
        <h3 className="px-5 pt-5 text-[13px] leading-[18px] text-ink-3">
          <span className="font-mono text-xs tabular">{view.total}</span>{" "}
          {view.total === 1 ? "incident" : "incidents"} in the last {period}{" "}
          days
        </h3>
        <ul aria-label="Places" className="mt-2 flex flex-col px-5">
          {view.places.map((p) => (
            <PlaceRow
              key={p.country}
              label={p.name}
              count={p.count}
              on={chosen === p.country}
              onChoose={() => onChoose(chosen === p.country ? null : p.country)}
            />
          ))}
          {view.unplaced.length > 0 && (
            <PlaceRow
              label="Not placed (no known location)"
              count={view.unplaced.length}
              on={chosen === UNPLACED}
              onChoose={() => onChoose(chosen === UNPLACED ? null : UNPLACED)}
              muted
            />
          )}
          {view.total === 0 && (
            <li className="py-3 text-[14px] leading-5 text-ink-3">
              No incidents in this period yet.
            </li>
          )}
        </ul>
        <div
          aria-live="polite"
          className="mt-auto border-t border-rule px-5 pt-4 pb-5"
        >
          {listTitle ? (
            <>
              <h4 className="text-[14px] leading-5 font-bold text-ink">
                {listTitle}
              </h4>
              <GroupedIncidents key={chosen ?? ""} items={list} />
            </>
          ) : (
            <p className="text-[13px] leading-[18px] text-ink-3">
              Choose a place to list its incidents.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function PlaceRow({
  label,
  count,
  on,
  onChoose,
  muted = false,
}: {
  label: string;
  count: number;
  on: boolean;
  onChoose: () => void;
  muted?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        onClick={onChoose}
        className={cn(
          "flex min-h-10 w-full items-baseline justify-between gap-4 border-t border-rule py-2 text-left text-[14px] leading-5 transition-colors duration-(--motion-fast) hover:text-ink",
          muted ? "text-ink-3" : "text-ink-2",
          on && "font-bold text-ink",
        )}
      >
        <span className="flex items-center gap-2">
          {label}
          {on && <Check aria-hidden className="size-4" strokeWidth={2} />}
        </span>
        <span className="font-mono text-xs tabular">{count}</span>
      </button>
    </li>
  );
}

/** How many groups a place lists before "Show all". */
const FIRST_GROUPS = 6;

/**
 * A place's incidents, grouped by name (#19, the owner: a place with many incidents read as a
 * long run of "Windows security flaw" rows): one row per name with how many there are, the most
 * recent first, the first few shown and the rest behind "Show all", scrolling inside the panel
 * instead of growing the dialog. Each row links to the newest incident of its name.
 */
export function GroupedIncidents({ items }: { items: IncidentRef[] }) {
  const [all, setAll] = useState(false);
  const groups = useMemo(() => {
    const by = new Map<string, { name: string; count: number; newest: IncidentRef }>();
    for (const i of items) {
      const g = by.get(i.name);
      if (!g) by.set(i.name, { name: i.name, count: 1, newest: i });
      else {
        g.count += 1;
        if (Date.parse(i.published_at) > Date.parse(g.newest.published_at)) g.newest = i;
      }
    }
    return [...by.values()].sort(
      (a, b) => Date.parse(b.newest.published_at) - Date.parse(a.newest.published_at),
    );
  }, [items]);
  if (groups.length === 0) return null;
  const shown = all ? groups : groups.slice(0, FIRST_GROUPS);
  return (
    <div className="mt-2">
      <ul
        aria-label="Incidents, grouped by name"
        className="flex max-h-[min(40dvh,320px)] flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]"
      >
        {shown.map((g) => (
          <li key={g.name} className="flex items-baseline justify-between gap-3 text-[14px] leading-5">
            {hasEventPage(String(g.newest.id)) ? (
              <Link
                href={eventPath(g.newest.id)}
                className="min-w-0 text-ink underline decoration-rule decoration-1 underline-offset-[3px] hover:decoration-ink"
              >
                {g.name}
              </Link>
            ) : (
              <span className="min-w-0 text-ink">{g.name}</span>
            )}
            {g.count > 1 && (
              <span className="flex-none text-[13px] text-ink-3">
                <span className="font-mono text-xs tabular">{g.count}</span> of them
              </span>
            )}
          </li>
        ))}
      </ul>
      {groups.length > FIRST_GROUPS && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-2 text-[13px] font-medium text-ink underline underline-offset-4"
        >
          {all ? "Show fewer" : `Show all ${groups.length}`}
        </button>
      )}
    </div>
  );
}
