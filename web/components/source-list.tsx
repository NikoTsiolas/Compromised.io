"use client";

// The sources, as one line of state and a short list (the owner, 2026-12-01: "maybe we can have
// the sources expanded? so show like 3 of them then expand"). The line says how many sources are
// checked and how many are in trouble; the list puts the failing first, then the late, then those
// not checked yet, and shows three until the reader asks for the rest. A plain button with
// aria-expanded rather than a Bencho block: its nearest blocks (Expand card, Day agenda) are made
// to perform, and this only needs to open. After status pages such as incident.io's, which give a
// component one line and its state in words.
import { useState } from "react";

import { LocalTime } from "@/components/feed/local-time";
import type { IngestionStatus } from "@/lib/api";

type Source = IngestionStatus["sources"][number];

/** How many show before the reader asks for the rest. */
const SHOWN = 3;
const ORDER: Record<Source["state"], number> = { failing: 0, stale: 1, pending: 2, ok: 3 };

export function SourceList({ status, now }: { status: IngestionStatus; now?: Date }) {
  const [all, setAll] = useState(false);
  const sorted = [...status.sources].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  const shown = all ? sorted : sorted.slice(0, SHOWN);
  const count = (s: Source["state"]) => sorted.filter((x) => x.state === s).length;
  const trouble = [
    count("failing") && `${count("failing")} failing`,
    count("stale") && `${count("stale")} late`,
    count("pending") && `${count("pending")} not checked yet`,
  ].filter(Boolean);
  const n = sorted.length;

  return (
    <div>
      <p className="text-[0.875rem] leading-5 text-ink-2" data-slot="sources-state">
        {n} {n === 1 ? "source" : "sources"} checked
        {trouble.length ? ": " : ", all working"}
        {trouble.map((t, i) => (
          <span key={String(t)} className={i === 0 && count("failing") ? "text-red-ink" : undefined}>
            {i > 0 ? ", " : ""}
            {t}
          </span>
        ))}
      </p>
      <ul aria-label="Sources" id="sources-list" className="mt-2 flex flex-col gap-2">
        {shown.map((source) => (
          // Each source's state in words, not a coloured square (#18); times in monospace.
          <li
            key={source.id}
            data-state={source.state}
            className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.8125rem] leading-[1.125rem]"
          >
            <span className="min-w-0 truncate text-ink">{source.name}</span>
            <span className="flex-none text-ink-3">
              <State source={source} now={now} />
            </span>
          </li>
        ))}
      </ul>
      {n > SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls="sources-list"
          onClick={() => setAll((a) => !a)}
          className="mt-2 text-[0.8125rem] leading-[1.125rem] font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
        >
          {all ? "Show fewer sources" : `Show all ${n} sources`}
        </button>
      )}
    </div>
  );
}

function State({ source, now }: { source: Source; now?: Date }) {
  if (source.state === "failing" && !source.last_success_at) return <span className="text-red-ink">Failing</span>;
  if (source.state === "pending" || !source.last_success_at) return <>Not checked yet</>;
  // Say what the time is (the last good check) and, when late, that it is late (#18 review).
  const time = <LocalTime iso={source.last_success_at} style="short" now={now} className="font-mono text-xs" />;
  if (source.state === "failing")
    return (
      <>
        <span className="text-red-ink">Failing</span>, worked {time}
      </>
    );
  if (source.state === "stale") return <>Late, checked {time}</>;
  return time;
}
