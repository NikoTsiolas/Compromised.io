"use client";

// The calendar instrument (#18): how many incidents were recorded each day, from the stored
// incidents (GET /v1/days). A day counts an incident on the UTC day its earliest source made it
// public. Commentary never counts, and attacker claims nobody else reported are left out (they
// are not in the log). Days before tracking began are outlined, never filled, and the caption
// says when tracking began. Pointing at or focusing a day shows its date and count; choosing it
// lists its incidents beneath.
//
// Mobbin references: Atoms and Brick (a "since <date>" line under a day grid, so the empty start
// is explained), Bevel's fitness calendar (a small key that names each step), Finch's mood
// calendar (days with no data drawn differently from days with a zero).
import { useEffect, useMemo, useRef, useState } from "react";

import {
  countLabel,
  dayLabel,
  IncidentCalendar,
} from "@/components/bencho-pro/incident-calendar/incident-calendar";
import { IncidentLinks } from "@/components/log/globe-panel";
import { incidents, longDay, type Days } from "@/lib/incident-log";
import { cn } from "@/lib/utils";

export function CalendarPanel({ days }: { days: Days | null }) {
  // Opens on the latest day anything was recorded, so the list beneath is never empty at first.
  const latest = useMemo(
    () => (days ? [...days.days].reverse().find((d) => d.count > 0)?.date ?? null : null),
    [days],
  );
  const [chosen, setChosen] = useState<string | null>(latest);
  // Phones show a day's list only once the reader chooses a day (the page is long enough there).
  const [picked, setPicked] = useState(false);
  const day = days?.days.find((d) => d.date === chosen) ?? null;
  const total = days?.days.reduce((n, d) => n + d.count, 0) ?? 0;
  // The calendar takes its column's whole width, so its grid lines up with the text above it.
  const [width, setWidth] = useState(328);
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

  return (
    <section aria-labelledby="calendar-title" className="flex w-full min-w-0 flex-col">
      <h2 id="calendar-title" className="text-[15px] leading-5 font-bold text-ink">
        Incidents each day
      </h2>
      <p className="mt-1 max-w-[42ch] text-[14px] leading-5 text-ink-2">
        One square per day, darker on busier days. Choose a day to see what was recorded.
      </p>

      {!days ? (
        <p className="mt-6 text-[13px] leading-[18px] text-ink-3">
          The calendar could not be loaded. Please try again in a minute.
        </p>
      ) : (
        <>
          <div ref={column} className="mt-1">
            <IncidentCalendar
              width={width}
              // 13 weeks by 7 days and the month names: about 3 wide to 2 tall.
              height={Math.min(260, Math.round(width / 1.55))}
              days={days.days}
              selected={chosen}
              onSelect={(d) => {
                setChosen(d);
                setPicked(true);
              }}
              label={`Incidents recorded each day for the last ${days.days.length} days, ${incidents(total)} in all`}
            />
          </div>
          <Key />
          <p className="mt-2 text-[13px] leading-[18px] text-ink-3" data-slot="tracking">
            {days.first_tracked_day
              ? `Tracking began ${longDay(days.first_tracked_day)}; outlined days come before that. Attacker claims nobody else has reported are not counted.`
              : "Tracking has not begun yet: no reports are stored."}
          </p>
          <div aria-live="polite" className="mt-auto border-t border-rule pt-3">
            {day ? (
              <>
                <h3 className="flex items-baseline justify-between gap-4 text-[14px] leading-5 font-bold text-ink">
                  <span>{dayLabel(day.date)}</span>
                  <span className="text-[13px] font-normal text-ink-2">{countLabel(day)}</span>
                </h3>
                {/* Phones: the outlined day is named here; its list waits for a tap. */}
                <div className={cn(!picked && "max-sm:hidden")}>
                  <IncidentLinks items={day.incidents} />
                </div>
              </>
            ) : (
              <p className="text-[13px] leading-[18px] text-ink-3">
                Choose a day to list its incidents.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** The key: what each shade means, in words as well as squares. */
function Key() {
  const swatch = "inline-block size-2.5 flex-none";
  return (
    <ul
      aria-label="Key"
      className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-ink-3"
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
