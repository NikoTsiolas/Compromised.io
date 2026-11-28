"use client";

// The calendar instrument (#18), at the top of the incident log since the owner's review of
// 2026-11-28 ("make the incidents by each day on the top above the posts ... and colour code the
// density"): how many incidents were recorded each day, from the stored incidents (GET
// /v1/days). A day counts an incident on the UTC day its earliest source made it public.
// Commentary never counts, and attacker claims nobody else reported are left out. Days before
// tracking began are small faint squares, never full cells, and the caption says when tracking began. Choosing a
// day filters the cards below it (the page holds the choice); choosing it again shows every day.
//
// It shows as many whole weeks as its width allows (26 or more on a desktop, up to a year), newest at
// the right, so the strip is filled at every width up to the 1600px container.
//
// Mobbin references: Atoms and Brick (a "since <date>" line under a day grid), Bevel (a key that
// names each step), Finch (days with no data drawn differently from days with a zero).
import { ChartNoAxesColumn, Grip } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  countLabel,
  dayLabel,
  IncidentCalendar,
} from "@/components/bencho-pro/incident-calendar/incident-calendar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { incidents, longDay, type Days } from "@/lib/incident-log";
import { cn } from "@/lib/utils";

const pressed =
  "rounded-full text-ink-3 hover:bg-transparent hover:text-ink aria-pressed:bg-transparent aria-pressed:border-ink aria-pressed:text-ink data-[pressed]:border-ink data-[pressed]:text-ink";
const MAX_WEEKS = 52;
const MIN_WEEKS = 9;
/** A week's width in the calendar's own units (a 12px square and its 3px gap). */
const WEEK_PX = 15;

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

  // A strip: thin, but not so thin a day is hard to choose. Its height sets the square's size,
  // and as many weeks as fit at that size fill the width (up to a year).
  const height = Math.min(176, Math.max(140, Math.round(width / 2.6)));
  const weekPx = WEEK_PX * ((height - 12) / (7 * WEEK_PX + 20));
  const weeks = Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, Math.floor((width - 8) / weekPx)));
  const shown = useMemo(() => {
    if (!days) return [];
    // Whole weeks ending today: the last day and enough before it to fill `weeks` columns.
    const all = days.days;
    const last = new Date(`${all[all.length - 1].date}T00:00:00Z`);
    const lead = (last.getUTCDay() + 6) % 7; // days since Monday
    return all.slice(Math.max(0, all.length - ((weeks - 1) * 7 + lead + 1)));
  }, [days, weeks]);
  const total = shown.reduce((n, d) => n + d.count, 0);
  const [standing, setStanding] = useState(false);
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
            label={`Incidents recorded each day for the last ${shown.length} days, ${incidents(total)} in all`}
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
              ? `Tracking began ${longDay(days.first_tracked_day)}; the faint days come before that. Attacker claims nobody else has reported are not counted.`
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
        <span aria-hidden className="grid size-3 flex-none place-items-center">
          <span className="size-1.5 rounded-[1px] bg-(--c-heat-untracked)" />
        </span>
        Not tracked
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
