"use client";
// What to do as a tracker (v1 layouts, #29; the owner, 2026-12-02, pasting Bencho's "Progress
// tracker": "add this for the check off but obviously bigger"). Adapted from the Bencho
// "Progress tracker" block (progress-tracker, Bencho Pro licence, see README.md): used here,
// never redistributed. This is progress on one incident's steps only; there are no points,
// levels or leaderboards anywhere (the owner's standing rule), and he chose this bar himself.
//
// Changed from the block: controlled by the page (ticks are kept on the account or in this
// browser, components/incident/steps.tsx), the width of the main column with larger circles and
// type, rows that wrap and carry each step's time, the count of people who did it and, behind
// "Why and where from", its detail, why it helps and its source. The bar is one solid colour,
// the site's "done" green, not the block's gradient (the owner bans gradients), and the circles
// fill in the same green, so done always looks the same. Saved ticks are drawn as they are on
// load: the pop, the bar's run and the finish only play for a change the reader makes.
import { ChevronDown, Clock3, ExternalLink, Info, Users } from "lucide-react";
import { type CSSProperties, useState } from "react";

import "./progress-tracker.css";

/* ══ Progress tracker ═════════════════════════════════════
   A count, a bar, and the tasks. Tick one and four things happen as
   one: the circle fills and a tick draws in it, a line crosses the
   words out and they fall back to mute, the bar springs to its new
   length, and the count rolls a digit
   — up when you tick, down when you untick.

   ── EVERY TASK KEEPS ITS PLACE ──────────────────────────
   A ticked task stays where it was, crossed out. The list is a list
   you are working down, and a row that moves out from under the
   pointer is a row you have to find again.

   ── THE FINISH IS AN EVENT ──────────────────────────────
   A single tick is quiet: the fill, the line, the bar. Tick the last
   one and every row throws a spray of dots out of its circle in turn,
   top to bottom, while the count becomes a check. The spray is keyed
   by a counter, so it plays on the finish and never on mount.

   ── SPARKS OFF THE HEAD ─────────────────────────────────
   Every step forward lets a few plain dots lift off the bar's leading
   edge as it lands and fade. Kept plain on purpose: ten small solid
   dots, a short rise, no glow, no bloom. Only forward: unticking takes
   the bar back quietly. Keyed by a counter, so a burst plays on a tick
   and never on mount.

   ── ALL DONE IS A STATE, NOT AN END ─────────────────────
   Untick anything and it is back to work. */

/* How hard it lands: the bezier's second control point, 50 being what the block was tuned to. */
const overshoot = (bounce: number, tuned: number) => Number((1 + (bounce / 100) * (tuned - 1) * 2).toFixed(3));
const curve = (bounce: number, tuned: number, x1 = 0.28, x2 = 0.36) =>
  `cubic-bezier(${x1}, ${overshoot(bounce, tuned)}, ${x2}, 1)`;

/* the dust: motes round the head that lift and drift, fixed once so every burst is the same shape
   (and the server and the browser draw the same thing) */
const SPARKS = Array.from({ length: 10 }, (_, k) => {
  const r = (n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    x0: (r(1) - 0.5) * 10,
    y0: (r(2) - 0.5) * 4,
    x: (r(3) - 0.5) * 18,
    y: -(10 + r(4) * 12),
    s: 2.5 + r(5),
    d: Math.round(r(6) * 160),
    t: Math.round(700 + r(7) * 300),
  };
});
/* the spray: eight dots, evenly round the circle */
const DOTS = Array.from({ length: 8 }, (_, k) => (k / 8) * Math.PI * 2 + Math.PI / 8);

function Roll({ value, up }: { value: string; up: boolean }) {
  return (
    <span className="prt-roll">
      <span key={value} className="prt-roll-in" data-up={up || undefined}>
        {value}
      </span>
    </span>
  );
}

export type TrackerStep = {
  id: string;
  title: string;
  detail: string;
  why: string;
  effort: string;
  sourceUrl: string;
  sourceName?: string;
  /** Readers who ticked it, this reader included when signed in; shown only above zero. */
  people: number;
  /** Something to keep in mind rather than to do ("Do not look for the stolen files"): shown as
   * a plain note, not a tickbox, and outside the count. */
  note?: boolean;
};

export function ProgressTracker({
  steps,
  done,
  onToggle,
  kept,
  bounce = 40,
}: {
  steps: TrackerStep[];
  done: string[];
  onToggle: (ids: string[], tick: boolean) => void;
  /** Where the ticks are kept, said once at the foot. */
  kept?: string;
  bounce?: number;
}) {
  /* animation only for what the reader changes here, never for saved state */
  const [live, setLive] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);
  const [sprays, setSprays] = useState(0);
  const [up, setUp] = useState(true);
  const [burst, setBurst] = useState<{ k: number; at: number } | null>(null);

  const tasks = steps.filter((s) => !s.note);
  const notes = steps.filter((s) => s.note);
  const n = tasks.filter((s) => done.includes(s.id)).length;
  const total = tasks.length;
  const all = total > 0 && n === total;

  const change = (ids: string[], tick: boolean) => {
    setLive(true);
    setFresh((f) => [...new Set([...f, ...ids])]);
    setUp(tick);
    const next = tick ? n + ids.filter((id) => !done.includes(id)).length : n - ids.filter((id) => done.includes(id)).length;
    if (tick) setBurst((b) => ({ k: (b?.k ?? 0) + 1, at: next / total }));
    if (tick && next === total) setSprays((c) => c + 1);
    onToggle(ids, tick);
  };

  return (
    <div className="prt" data-notes-only={total === 0 || undefined} data-all={all || undefined} data-live={live || undefined} data-slot="tracker">
      {/* with only notes there is nothing to count: no "0 of 0 done" (round 4 audit) */}
      {total > 0 && (
      <div className="prt-head">
        <p className="prt-title" aria-live="polite">
          <Roll value={all ? "All done" : `${n} of ${total} done`} up={up} />
        </p>
        <span className="prt-count" aria-hidden="true">
          <span className="prt-num">
            <Roll value={String(n)} up={up} />
          </span>
          /{total}
          <svg className="prt-done" viewBox="0 0 16 16">
            <path d="M3.5 8.4 6.6 11.3 12.5 4.9" pathLength={1} />
          </svg>
        </span>
      </div>
      )}
      {total > 0 && (
      <div className="prt-track">
        <div
          className="prt-bar"
          role="progressbar"
          aria-label="Steps done on this incident"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={n}
          aria-valuetext={`${n} of ${total} done`}
        >
          <span
            className="prt-fill"
            style={{
              clipPath: `inset(0 ${((1 - (total ? n / total : 0)) * 100).toFixed(3)}% 0 0 round 999px)`,
              transitionTimingFunction: curve(bounce, 1.08),
            }}
          >
          </span>
        </div>
        {burst && (
          <span key={burst.k} className="prt-sparks" aria-hidden="true" style={{ left: `${burst.at * 100}%` }}>
            {SPARKS.map((p, k) => (
              <i
                key={k}
                style={
                  {
                    "--x0": `${p.x0.toFixed(1)}px`,
                    "--y0": `${p.y0.toFixed(1)}px`,
                    "--x": `${p.x.toFixed(1)}px`,
                    "--y": `${p.y.toFixed(1)}px`,
                    "--s": `${p.s.toFixed(1)}px`,
                    "--d": `${p.d}ms`,
                    "--t": `${p.t}ms`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
      </div>
      )}
      <ol className="prt-list" aria-label="Steps">
        {tasks.map((step, i) => {
          const checked = done.includes(step.id);
          return (
            <li key={step.id} data-step={step.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                className="prt-step"
                data-fresh={fresh.includes(step.id) || undefined}
                onClick={() => change([step.id], !checked)}
              >
                <span className="prt-check" aria-hidden="true">
                  <svg viewBox="0 0 16 16">
                    <path d="M4 8.3 6.8 11 12 5.4" pathLength={1} />
                  </svg>
                </span>
                <span className="prt-label">
                  <span>{step.title}</span>
                </span>
                {sprays > 0 && (
                  <span key={sprays} className="prt-spray" aria-hidden="true" style={{ "--prt-wait": `${i * 70}ms` } as CSSProperties}>
                    {DOTS.map((a, k) => (
                      <i key={k} style={{ "--x": `${Math.cos(a) * 21}px`, "--y": `${Math.sin(a) * 21}px` } as CSSProperties} />
                    ))}
                  </span>
                )}
              </button>
              <div className="prt-more">
                <p className="prt-meta">
                  <span className="prt-chip">
                    <Clock3 aria-hidden className="size-3.5" strokeWidth={2} />
                    {step.effort}
                  </span>
                  {step.people > 0 && (
                    <span className="prt-chip" data-slot="done-by">
                      <Users aria-hidden className="size-3.5" strokeWidth={2} />
                      {step.people.toLocaleString("en-GB")} {step.people === 1 ? "person has" : "people have"} done this
                    </span>
                  )}
                </p>
                <details className="prt-why">
                  <summary>
                    Why and where from
                    <ChevronDown aria-hidden className="size-3.5" strokeWidth={2} />
                  </summary>
                  <p>{step.detail}</p>
                  <p>
                    <span className="font-medium text-ink">Why: </span>
                    {step.why}
                  </p>
                  <a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {step.sourceName ? `From ${step.sourceName}` : "Where this comes from"}
                    <ExternalLink aria-hidden className="size-3" strokeWidth={1.75} />
                  </a>
                </details>
              </div>
            </li>
          );
        })}
      </ol>
      {notes.length > 0 && (
        <ul className="prt-notes" aria-label="Keep in mind" data-slot="notes">
          {notes.map((step) => (
            <li key={step.id} data-step={step.id}>
              <Info aria-hidden className="prt-note-mark" strokeWidth={2} />
              <span>
                <span className="prt-note-title">{step.title}</span> {step.detail}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="prt-foot" data-slot="handled">
        {kept && (
          <span className="prt-kept" data-slot="kept">
            {kept}
          </span>
        )}
        {all ? (
          <button type="button" className="prt-all" onClick={() => change(tasks.map((s) => s.id), false)}>
            Untick all
          </button>
        ) : (
          <button type="button" className="prt-all" onClick={() => change(tasks.map((s) => s.id), true)}>
            Mark all as done
          </button>
        )}
      </div>
    </div>
  );
}
