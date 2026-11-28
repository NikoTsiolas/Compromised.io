"use client";

// The calendar instrument (#18), at the top of the incident log since the owner's review of
// 2026-11-28 ("make the incidents by each day on the top above the posts ... and colour code the
// density"): how many incidents were recorded each day, from the stored incidents (GET
// /v1/days). A day counts an incident on the UTC day its earliest source made it public.
// Commentary never counts, and attacker claims nobody else reported are left out. Choosing a day
// with incidents filters the cards below it (the page holds the choice); choosing it again shows
// every day. Empty and quiet days are not choosable: they show their label and nothing else.
//
// The owner, 2026-11-28: "get rid of the box around the incidents each day section. and ensure
// that it takes up the full width of the section ... for the rest of the year just have them as
// empty. like github". So: no frame; the calendar year, January to December, as 53 week columns
// whose squares are sized from the column's width so the grid ends flush with the cards; days
// with no data (before tracking began, or still to come) one quiet empty cell, and the caption
// says when tracking began so an empty cell never reads as "nothing happened". Below 480px (a
// phone, or the centre column at 1024px) a year's 53 columns would be too small to choose, so it
// shows the recent weeks that fit at a choosable size, ending this week; a sideways scroller is
// ruled out on this page.
//
// Mobbin references: Atoms and Brick (a "since <date>" line under a day grid), Bevel (a key that
// names each step), Finch (days with no data drawn differently from days with a zero).
import { ChartNoAxesColumn, Grip } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  type CalendarDay,
  countLabel,
  dayLabel,
  IncidentCalendar,
} from "@/components/bencho-pro/incident-calendar/incident-calendar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { incidents, longDay, type Days } from "@/lib/incident-log";
import { cn } from "@/lib/utils";

const pressed =
  "rounded-full text-ink-3 hover:bg-transparent hover:text-ink aria-pressed:bg-transparent aria-pressed:border-ink aria-pressed:text-ink data-[pressed]:border-ink data-[pressed]:text-ink";
/** A week's width and the day grid's height (with its month names) in the calendar's own units. */
const WEEK_PX = 15;
const GRID_PX = 7 * WEEK_PX + 20;
/** Below this width (a phone, or the centre column at 1024px) a year's squares would be too small
 * to choose, so the recent weeks that fit at no smaller than PHONE_WEEK_PX each. */
const PHONE = 480;
const PHONE_WEEK_PX = 17;

export function CalendarPanel({
  days,
  chosen,
  onChoose,
}: {
  days: Days | null;
  /** The day the cards are filtered to, or null for every day. */
  chosen: string | null;
  onChoose: (day: string | null) => void;
}) {
  // The calendar takes the room it is given.
  const [width, setWidth] = useState(560);
  const column = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = column.current;
    if (!el) return;
    const fit = () => setWidth(Math.max(260, Math.floor(el.clientWidth)));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The calendar year on a desktop, the recent weeks on a phone; then the height that makes the
  // grid exactly as wide as the column.
  const [standing, setStanding] = useState(false);
  const flat = useMemo(() => (days ? (width < PHONE ? recent(days, width) : year(days)) : []), [days, width]);
  // Standing, a year's 53 weeks of bars would shrink into a sliver in a strip this thin, so the
  // bars stand for the weeks we track only (from the first tracked week to today); the strip
  // keeps the flat year's height, so nothing below it moves.
  const shown = useMemo(
    () => (standing && days ? tracked(days) : flat),
    [standing, days, flat],
  );
  const weeks = Math.ceil(
    (flat.length + (flat.length ? (new Date(`${flat[0].date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0)) / 7,
  );
  const scale = (width - 2) / Math.max(1, weeks * WEEK_PX - 3);
  const height = Math.round(GRID_PX * scale + 14);
  const total = shown.reduce((n, d) => n + d.count, 0);
  const span = shown.length && shown[0].date.endsWith("-01-01") ? "this year" : `the last ${shown.length} days`;

  const day = shown.find((d) => d.date === chosen) ?? null;

  return (
    <section aria-labelledby="calendar-title" className="flex min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="calendar-title" className="text-[16px] leading-[21px] font-bold text-ink">
          Incidents each day
        </h2>
        {days && (
          <ToggleGroup
            aria-label="Calendar view"
            value={[standing ? "standing" : "flat"]}
            onValueChange={(v: string[]) => v[0] && setStanding(v[0] === "standing")}
            size="sm"
          >
            <ToggleGroupItem value="flat" variant="outline" className={pressed} aria-label="Flat calendar" title="Flat calendar">
              <Grip aria-hidden className="size-3.5" strokeWidth={2} />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="standing"
              variant="outline"
              className={pressed}
              aria-label="Stand the days up as bars"
              title="Stand the days up as bars"
            >
              <ChartNoAxesColumn aria-hidden className="size-3.5" strokeWidth={2} />
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>
      <p className="mt-0.5 text-[14px] leading-5 text-ink-2">
        Darker is busier. Choose a day to see only its incidents.
      </p>

      <div ref={column} className="mt-3 min-w-0">
        {!days ? (
          <p className="text-[13px] leading-[18px] text-ink-3">
            The calendar could not be loaded. Please try again in a minute.
          </p>
        ) : (
          <IncidentCalendar
            days={shown}
            selected={chosen}
            onSelect={(d) => onChoose(d === chosen ? null : d)}
            standing={standing}
            width={width}
            height={height}
            label={`Incidents recorded each day, ${span}, ${incidents(total)} in all`}
          />
        )}
        <p aria-live="polite" className="sr-only">
          {day ? `Showing ${dayLabel(day.date)}: ${countLabel(day)}` : ""}
        </p>
      </div>
      {days && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
          <Key />
          <p className="text-[12px] leading-4 text-ink-3" data-slot="tracking">
            {days.first_tracked_day
              ? `Tracking began ${longDay(days.first_tracked_day)}; empty days come before that or are still to come. Attacker claims nobody else has reported are not counted.`
              : "Tracking has not begun yet: no reports are stored."}
          </p>
        </div>
      )}
    </section>
  );
}

/** The key: what each shade means, in words as well as squares. Numbers in monospace only. */
function Key() {
  const swatch = "inline-block size-3 flex-none rounded-[3px]";
  return (
    <ul
      aria-label="Key"
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] leading-4 text-ink-3"
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, "bg-(--c-heat-untracked)")} />
        No data
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, "bg-(--c-heat-0)")} />
        None
      </li>
      {[1, 2, 3, 4].map((n) => (
        <li key={n} className="flex items-center gap-1.5">
          <span aria-hidden className={swatch} style={{ background: `var(--c-heat-${n})` }} />
          <span className="font-mono text-[11px] tabular">{n === 4 ? "4+" : n}</span>
        </li>
      ))}
    </ul>
  );
}

const DAY_MS = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** January to December of the year the data ends in; days the API did not return have no data. */
function year(days: Days): CalendarDay[] {
  const all = days.days;
  const today = all[all.length - 1].date;
  const y = Number(today.slice(0, 4));
  const by = new Map(all.map((d) => [d.date, d]));
  const out: CalendarDay[] = [];
  for (let t = Date.UTC(y, 0, 1); t <= Date.UTC(y, 11, 31); t += DAY_MS) {
    const date = iso(t);
    const d = by.get(date);
    out.push(
      d
        ? { date, tracked: d.tracked, count: d.count }
        : { date, tracked: false, count: 0, future: date > today },
    );
  }
  return out;
}

/** The whole weeks that fit at a choosable size, ending with today's week (phones). */
function recent(days: Days, width: number): CalendarDay[] {
  const all = days.days;
  const weeks = Math.max(8, Math.floor((width + 3) / PHONE_WEEK_PX));
  const last = new Date(`${all[all.length - 1].date}T00:00:00Z`);
  const lead = (last.getUTCDay() + 6) % 7;
  return all
    .slice(Math.max(0, all.length - ((weeks - 1) * 7 + lead + 1)))
    .map((d) => ({ date: d.date, tracked: d.tracked, count: d.count }));
}

/** From the Monday of the first tracked week to today (the standing view). */
function tracked(days: Days): CalendarDay[] {
  const all = days.days;
  const first = all.findIndex((d) => d.tracked);
  if (first < 0) return recent(days, 8 * PHONE_WEEK_PX);
  const lead = (new Date(`${all[first].date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return all
    .slice(Math.max(0, first - lead))
    .map((d) => ({ date: d.date, tracked: d.tracked, count: d.count }));
}
