"use client";

// The calendar instrument (#18), at the top of the incident log since the owner's review of
// 2026-11-28 ("make the incidents by each day on the top above the posts ... and colour code the
// density"): how many incidents were recorded each day, from the stored incidents (GET
// /v1/days). A day counts an incident on the UTC day its earliest source made it public.
// Commentary never counts, and attacker claims nobody else reported are left out. Days before
// tracking began are outlined, never filled, and the caption says when tracking began. Choosing a
// day filters the cards below it (the page holds the choice); choosing it again shows every day.
//
// It shows as many whole weeks as its width allows (up to 26), newest at the right.
//
// Mobbin references: Atoms and Brick (a "since <date>" line under a day grid), Bevel (a key that
// names each step), Finch (days with no data drawn differently from days with a zero).
import { useEffect, useMemo, useRef, useState } from "react";

import {
  countLabel,
  dayLabel,
  IncidentCalendar,
} from "@/components/bencho-pro/incident-calendar/incident-calendar";
import { incidents, longDay, type Days } from "@/lib/incident-log";
import { cn } from "@/lib/utils";

const MAX_WEEKS = 26;
const MIN_WEEKS = 9;
/** Roughly how wide a week is drawn, so the number of weeks follows the room. */
const WEEK_PX = 26;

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

  const weeks = Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, Math.floor(width / WEEK_PX)));
  const shown = useMemo(() => {
    if (!days) return [];
    // Whole weeks ending today: the last day and enough before it to fill `weeks` columns.
    const all = days.days;
    const last = new Date(`${all[all.length - 1].date}T00:00:00Z`);
    const lead = (last.getUTCDay() + 6) % 7; // days since Monday
    return all.slice(Math.max(0, all.length - ((weeks - 1) * 7 + lead + 1)));
  }, [days, weeks]);
  const total = shown.reduce((n, d) => n + d.count, 0);
  const day = shown.find((d) => d.date === chosen) ?? null;

  return (
    <section
      aria-labelledby="calendar-title"
      className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]"
    >
      <div className="flex min-w-0 flex-col">
        <h2 id="calendar-title" className="text-[17px] leading-[22px] font-bold text-ink">
          Incidents each day
        </h2>
        <p className="mt-1 text-[14px] leading-5 text-ink-2">
          One square per day, darker on busier days. Choose a day to see only its incidents.
        </p>
        {days && (
          <>
            <Key />
            <p className="mt-3 text-[13px] leading-[18px] text-ink-3" data-slot="tracking">
              {days.first_tracked_day
                ? `Tracking began ${longDay(days.first_tracked_day)}; outlined days come before that. Attacker claims nobody else has reported are not counted.`
                : "Tracking has not begun yet: no reports are stored."}
            </p>
          </>
        )}
      </div>

      <div ref={column} className="min-w-0">
        {!days ? (
          <p className="text-[13px] leading-[18px] text-ink-3">
            The calendar could not be loaded. Please try again in a minute.
          </p>
        ) : (
          <IncidentCalendar
            days={shown}
            selected={chosen}
            onSelect={(d) => onChoose(d === chosen ? null : d)}
            width={width}
            height={Math.min(220, Math.max(150, Math.round(width / 3.4)))}
            label={`Incidents recorded each day for the last ${shown.length} days, ${incidents(total)} in all`}
          />
        )}
        <p aria-live="polite" className="sr-only">
          {day ? `Showing ${dayLabel(day.date)}: ${countLabel(day)}` : ""}
        </p>
      </div>
    </section>
  );
}

/** The key: what each shade means, in words as well as squares. Numbers in monospace only. */
function Key() {
  const swatch = "inline-block size-3 flex-none rounded-[3px]";
  return (
    <ul
      aria-label="Key"
      className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] leading-4 text-ink-3"
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, "border border-(--c-heat-untracked)")} />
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
