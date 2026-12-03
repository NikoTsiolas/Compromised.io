"use client";

// Trends (#23): the instruments that left the first page (the owner, 2026-12-01: the visuals
// there were "too much"), laid out with room to breathe: incidents each day across the top, then
// where the organisations hit are based beside the flaws attackers are using, then the companies
// hit most. Each says what it counts in one line; what every count counts is said once, at the
// top. Attacker dots are dropped for good ("it just looks too tacky"). Choosing a day lists that
// day's incidents under the calendar; choosing a company opens its incidents in Everything.
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import type { CompaniesByPeriod } from "@/components/bencho-pro/company-race/periods";
import { dayLabel } from "@/components/bencho-pro/incident-calendar/incident-calendar";
import { CalendarPanel } from "@/components/log/calendar-panel";
import { Companies } from "@/components/log/companies";
import { ChosenCompany, CompanySift } from "@/components/log/company-sift";
import { command } from "@/components/log/controls";
import { GlobePanel, GroupedIncidents } from "@/components/log/globe-panel";
import { PlaceChoice, type ChosenPlace } from "@/components/log/place-choice";
import { ExploitationChart } from "@/components/widgets/exploitation-chart";
import type { MonthFigure } from "@/components/widgets/types";
import { inPlace, type Days, type Places } from "@/lib/incident-log";

export function TrendsView({
  places,
  days,
  frequency,
  frequencyBasis = null,
  companies,
  sources,
}: {
  places: Places | null;
  days: Days | null;
  frequency: MonthFigure[] | null;
  /** What a month counts by, in the API's words (#22). */
  frequencyBasis?: string | null;
  companies: CompaniesByPeriod;
  /** The sources' status (components/source-list.tsx). */
  sources: ReactNode;
}) {
  const router = useRouter();
  const [day, setDay] = useState<string | null>(null);
  // A place chosen on the globe lists its incidents under it.
  const [place, setPlace] = useState<ChosenPlace | null>(null);
  const placeChoice = useMemo(() => ({ place, choose: setPlace }), [place]);
  const atPlace = useMemo(() => {
    if (!place || !places) return [];
    const ids = new Set(place.ids);
    const refs = [...places.places.flatMap((p) => p.incidents), ...places.unplaced_incidents];
    return refs.filter((r, i) => ids.has(String(r.id)) && refs.findIndex((x) => x.id === r.id) === i);
  }, [place, places]);
  const chosen = useMemo(() => days?.days.find((d) => d.date === day) ?? null, [days, day]);
  const recent = days ? days.days.slice(-30).reduce((n, d) => n + d.count, 0) : null;
  const busiest = useMemo(
    () =>
      (days?.days ?? [])
        .filter((d) => d.count > 0)
        .sort((a, b) => b.count - a.count || b.date.localeCompare(a.date))
        .slice(0, 4),
    [days],
  );
  const toCompany = useMemo(
    () => (company: string | null) => company && router.push(`/everything?company=${encodeURIComponent(company)}`),
    [router],
  );
  return (
    <CompanySift.Provider value={toCompany}>
      <ChosenCompany.Provider value={null}>
        <div className="flex flex-col">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-bold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
            Trends
          </h1>
          {recent !== null && (
            <p className="mt-2 text-[1rem] leading-6 text-ink" data-slot="statement">
              <span className="font-mono font-bold tabular">{recent}</span> {recent === 1 ? "incident" : "incidents"} in
              the last 30 days.
            </p>
          )}
          <p className="mt-1 text-[0.875rem] leading-5 text-ink-3">
            Incidents where an organisation was itself hit.{" "}
            <a href="#how-we-count" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              How we count
            </a>
          </p>

          {/* The calendar starts where the data starts, so while there are few weeks it is narrow;
              the day's incidents (or the busiest days) sit beside it instead of an empty band. */}
          <div className="mt-10 grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-2" data-slot="calendar-band">
            <CalendarPanel days={days} chosen={day} onChoose={setDay} />
            {chosen ? (
              <div className="flex flex-col gap-3" data-slot="day">
                <button type="button" onClick={() => setDay(null)} className={`${command} self-start`}>
                  {dayLabel(chosen.date)}
                  <X aria-hidden className="size-3.5" strokeWidth={2} />
                  <span className="sr-only">: show every day</span>
                </button>
                <div className="text-[0.9375rem] leading-[1.375rem]">
                  <GroupedIncidents items={chosen.incidents} />
                </div>
              </div>
            ) : (
              busiest.length > 0 && (
                <section aria-labelledby="busiest-title" className="flex min-w-0 flex-col" data-slot="busiest">
                  <h2 id="busiest-title" className="text-[0.9375rem] leading-5 font-bold text-ink">
                    The busiest days
                  </h2>
                  <p className="mt-1 text-[0.875rem] leading-5 text-ink-2">Choose one, or a day on the calendar, to see its incidents.</p>
                  <ul className="mt-3 flex flex-col border-t border-rule">
                    {busiest.map((d) => (
                      <li key={d.date} className="border-b border-rule">
                        <button
                          type="button"
                          onClick={() => setDay(d.date)}
                          className="group flex min-h-11 w-full items-baseline gap-4 py-2.5 text-left"
                        >
                          <span className="w-24 flex-none text-[0.9375rem] leading-5 font-medium text-ink group-hover:underline group-hover:underline-offset-4">
                            {dayLabel(d.date)}
                          </span>
                          <span className="w-24 flex-none text-[0.875rem] leading-5 text-ink-2 tabular">
                            {d.count} {d.count === 1 ? "incident" : "incidents"}
                          </span>
                          <span className="min-w-0 truncate text-[0.875rem] leading-5 text-ink-3">
                            {[...new Set(d.incidents.map((i) => i.name))].join(", ")}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )}
          </div>

          <div className="mt-14 grid grid-cols-1 gap-x-16 gap-y-14 border-t border-rule pt-12 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col">
              <PlaceChoice.Provider value={placeChoice}>
                <GlobePanel places={places} />
              </PlaceChoice.Provider>
              {place && (
                <div className="mt-5 flex flex-col gap-3" data-slot="place">
                  <h3 className="text-[0.9375rem] leading-5 font-bold text-ink">
                    Incidents at organisations based in {inPlace(place.name)}
                  </h3>
                  <button type="button" onClick={() => setPlace(null)} className={`${command} self-start`}>
                    {place.name}
                    <X aria-hidden className="size-3.5" strokeWidth={2} />
                    <span className="sr-only">: show every place</span>
                  </button>
                  <div className="text-[0.9375rem] leading-[1.375rem]">
                    <GroupedIncidents items={atPlace} />
                  </div>
                </div>
              )}
            </div>
            <section aria-labelledby="chart-title" className="relative z-10 flex min-w-0 flex-col">
              <h2 id="chart-title" className="text-[0.9375rem] leading-5 font-bold text-ink">
                Flaws attackers are using
              </h2>
              <p className="mt-1 text-[0.875rem] leading-5 text-ink-2">
                Flaws on the US government&rsquo;s list of exploited vulnerabilities (CISA KEV), by month.
                {frequencyBasis && <> {frequencyBasis}</>}
              </p>
              <div className="mt-4">
                <ExploitationChart frequency={frequency} />
              </div>
            </section>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-x-16 gap-y-14 border-t border-rule pt-12 lg:grid-cols-2">
            <Companies companies={companies} />
            {/* The counting rule and the sources, said once at the foot rather than first (baseline
                audit, 2026-12-02, #12: a legal definition and "1 failing, 13 late" led the page). */}
            <section aria-labelledby="how-we-count" className="flex min-w-0 flex-col" data-slot="how-we-count">
              <h2 id="how-we-count" className="scroll-mt-24 text-[0.9375rem] leading-5 font-bold text-ink">
                How we count
              </h2>
              <p className="mt-1 max-w-[64ch] text-[0.875rem] leading-5 text-pretty text-ink-2" data-slot="rule">
                {days?.rule ??
                  "Counts incidents in which an organisation was itself hit, each reported by a news outlet or an official source."}
              </p>
              <details className="mt-4 group" data-slot="sources">
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-[0.875rem] leading-5 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink [&::-webkit-details-marker]:hidden">
                  Where it comes from, and when each source was last checked
                </summary>
                <div className="mt-3">{sources}</div>
              </details>
            </section>
          </div>
        </div>
      </ChosenCompany.Provider>
    </CompanySift.Provider>
  );
}
