"use client";

// "Companies hit most" in the incident log's sidebar (#18). Bencho Pro: adapted from the "Race
// bars" block (race-bars, RaceBars), whose comments are kept below where the code they describe
// is kept.
//
// The owner, 2026-11-28: "we should have the company logo next to the companies hit most. with
// the number or some type of color there as a list relevant to how bad it's been". Kept from the
// block: ranked rows of a round mark, a bar against a fixed scale and the figure at the right;
// rows that hold their place in the DOM and slide to their rank, so an overtake is a slide, never
// a remount. Changed for Compromised: what is measured is the number of distinct incidents that
// named the company in the period (the API's most-reported rule: commentary and attacker claims
// nobody else reported never count), not a severity anyone made up; the bar's colour is the
// calendar's blue step for that count, so more reads deeper, the same as a busy day; no brand
// hues; the period is the page's 7 / 30 / 90 days, chosen with three pills, and the rows slide
// to their new rank when it changes; there is no play button, timeline or year figure (a month of
// data does not race, and a looping sidebar is decoration the owner asked us to avoid); a row is
// a button that sifts the incidents to that company; the mark is the site's one company mark
// (components/feed/company-avatar.tsx).

/* ══ Race bars ═════════════════════════════════════════════
   A race: every item is a bar, time plays through on its own, the bars
   grow, the figures count, and whenever one passes another they swap
   places on a spring.

   ── THE BARS GROW AGAINST A FIXED SCALE ──────────────────
   The scale is the race's final high, fixed for the whole run, so every
   bar visibly grows from the start (2026-11-07: scaled to the current
   leader, the leader always filled the width and the bars looked still
   while only the figures moved).
   (Compromised: the scale is the highest count in any period, so a bar
   grows as the period widens instead of every leader filling the width.)

   ── THE RANK IS A PLACE, NOT AN ORDER ────────────────────
   Rows stay in the DOM in one order forever; only their offset changes,
   to their rank times a row, so an overtake is a slide, never a remount.

   (Compromised: under reduced motion the rows and bars move at once.) */
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { OrganisationFigure } from "@/components/widgets/types";
import { cn } from "@/lib/utils";

import { type CompaniesByPeriod, RACE_PERIODS, type RacePeriod } from "./periods";

import "./company-race.css";

/** Rows shown in a period. */
const SHOWN = 6;
/** A row and the space under it, in px. */
const ROW = 40;

const step = (n: number) => (n <= 0 ? 0 : Math.min(4, n));

export function CompanyRace({
  companies,
  period,
  onPeriod,
  chosen,
  onChoose,
}: {
  companies: CompaniesByPeriod;
  period: RacePeriod;
  onPeriod: (p: RacePeriod) => void;
  /** The company the incidents are narrowed to, if any. */
  chosen: string | null;
  onChoose: (name: string | null) => void;
}) {
  const now = (companies[period] ?? []).slice(0, SHOWN);
  // Every company any period ranks, in one fixed order: the rows never remount.
  const all = new Map<string, OrganisationFigure>();
  for (const p of RACE_PERIODS) for (const c of (companies[p] ?? []).slice(0, SHOWN)) all.set(c.name, c);
  const rank = new Map(now.map((c, i) => [c.name, i]));
  // (Compromised, baseline audit 2026-12-02, #13: keyboard focus visited the rows A to Z while
  // they were drawn by rank. The shown rows are kept in rank order in the DOM, the hidden ones
  // after them; keyed, so React moves a row rather than remounting it.)
  const names = [...all.keys()].sort(
    (a, b) => (rank.get(a) ?? SHOWN) - (rank.get(b) ?? SHOWN) || a.localeCompare(b),
  );
  // (Compromised: when every shown company has the same count, bars of one length say nothing,
  // so only the figures show.)
  const level = now.length > 1 && now.every((c) => c.count === now[0].count);
  const count = new Map(now.map((c) => [c.name, c.count]));
  // (Compromised: never less than 5, so with little data, every company at 1, the bars read as
  // short rather than all at full length.)
  const high = Math.max(
    5,
    ...RACE_PERIODS.flatMap((p) => (companies[p] ?? []).map((c) => c.count)),
  );

  return (
    <div className="crace">
      <div role="group" aria-label="Period" className="crace-periods">
        {RACE_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={p === period}
            onClick={() => onPeriod(p)}
            className="crace-period"
          >
            {p} days
          </button>
        ))}
      </div>
      {now.length === 0 ? (
        <p className="mt-3 text-[0.8125rem] leading-[1.125rem] text-ink-3">No incidents in this period yet.</p>
      ) : (
        <>
        {level && (
          <p className="mt-2 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="race-level">
            Each has {now[0].count} {now[0].count === 1 ? "incident" : "incidents"} in the last {period} days.
          </p>
        )}
        <ol className="crace-rows" style={{ height: now.length * ROW }} aria-label={`Companies hit most, last ${period} days`} data-level={level || undefined}>
          {names.map((name) => {
            const r = rank.get(name);
            const shown = r !== undefined;
            const n = count.get(name) ?? 0;
            const on = chosen?.toLowerCase() === name.toLowerCase();
            return (
              <li
                key={name}
                className="crace-row"
                data-shown={shown || undefined}
                aria-hidden={!shown || undefined}
                style={{ transform: `translateY(${(shown ? r : now.length) * ROW}px)` }}
              >
                <button
                  type="button"
                  tabIndex={shown ? 0 : -1}
                  aria-pressed={on}
                  onClick={() => onChoose(on ? null : name)}
                  className={cn("crace-btn", on && "crace-btn-on")}
                >
                  <CompanyAvatar organization={name} logo={all.get(name)?.logo} size="sm" />
                  <span className="crace-mid">
                    <span className="crace-name">{name}</span>
                    {!level && (
                      <span aria-hidden className="crace-track">
                        <span
                          className="crace-bar"
                          style={{
                            width: `${Math.max(6, (n / high) * 100)}%`,
                            background: `var(--c-heat-${Math.max(1, step(n))})`,
                          }}
                        />
                      </span>
                    )}
                  </span>
                  <span className="crace-val">
                    <span className="font-mono tabular">{n}</span>
                    <span className="sr-only"> {n === 1 ? "incident" : "incidents"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        </>
      )}
    </div>
  );
}
