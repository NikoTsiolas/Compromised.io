"use client";

// Sifting the incident log (#18; the owner, 2026-11-28: "have a side bar on the left as well for
// options to sift through similar to that higgsfield screenshot"). One way to do each thing: the
// kinds of incident and Watching are a quiet vertical list in the left sidebar from 1024px, and a
// horizontal row above the cards below that; choosing a company in "Hit most" narrows to that
// company. Research and Trending show their own lists in place (#19: the Feed that had them is
// gone). State reads from words,
// weight and one ink highlight, never from a marker glyph.
import { useState, type ReactNode } from "react";

import { CompanyRace } from "@/components/bencho-pro/company-race/company-race";
import type { CompaniesByPeriod, RacePeriod } from "@/components/bencho-pro/company-race/periods";
import { cn } from "@/lib/utils";

/** The kinds a reader can narrow the log to, by the API's tab ids. */
export const KINDS: { id: string; label: string }[] = [
  { id: "all", label: "All incidents" },
  { id: "breaches", label: "Breaches" },
  { id: "ransomware", label: "Ransomware" },
  { id: "under-attack", label: "Under attack" },
  { id: "update-now", label: "Update now" },
  // Not incidents in the log's own list: the page loads them as views of their own (#19, the
  // Feed that held them is gone). Research is not an incident; Trending is a ranking.
  { id: "research", label: "Research" },
  { id: "trending", label: "Trending" },
];

export type Sifting = {
  kind: string;
  watching: boolean;
  company: string | null;
};

const row =
  "flex min-h-10 w-full items-center justify-between gap-3 rounded-full px-3.5 text-left text-[15px] leading-5 text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink";
const on = "bg-surface font-medium text-ink";

export function SiftSidebar({
  sift,
  onSift,
  companies,
  sources,
  rule,
}: {
  /** What the companies' counts count (#21), as the API says it. */
  rule?: string | null;
  sift: Sifting;
  onSift: (next: Sifting) => void;
  /** The companies named in the most incidents, for each period. */
  companies: CompaniesByPeriod;
  /** The sources' status list (components/ingestion-status.tsx). */
  sources: ReactNode;
}) {
  const kindOn = (id: string) => sift.kind === id && !sift.watching && !sift.company;
  const [period, setPeriod] = useState<RacePeriod>(30);
  return (
    <nav aria-label="Sift incidents" className="flex flex-col gap-6">
      <ul className="flex flex-col gap-0.5 max-lg:hidden">
        {KINDS.map((k) => (
          <li key={k.id}>
            <button
              type="button"
              aria-pressed={kindOn(k.id)}
              onClick={() => onSift({ kind: k.id, watching: false, company: null })}
              className={cn(row, kindOn(k.id) && on)}
            >
              {k.label}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-pressed={sift.watching}
            onClick={() => onSift({ kind: "all", watching: !sift.watching, company: null })}
            className={cn(row, sift.watching && on)}
          >
            Watching
          </button>
        </li>
      </ul>

      <section aria-labelledby="companies-title" className="px-3.5">
        <h2 id="companies-title" className="text-[15px] leading-5 font-bold text-ink">
          Companies hit most
        </h2>
        <p className="mt-0.5 mb-2.5 text-[13px] leading-[18px] text-ink-3">
          A longer, deeper bar is more incidents. Choose one to see them.
        </p>
        {rule && (
          // What counts (#21), as the API says it.
          <p className="mb-2.5 text-[12px] leading-4 text-ink-3" data-slot="rule">
            {rule}
          </p>
        )}
        <CompanyRace
          companies={companies}
          period={period}
          onPeriod={setPeriod}
          chosen={sift.company}
          onChoose={(company) => onSift({ kind: "all", watching: false, company })}
        />
      </section>

      <section aria-labelledby="sources-title" className="px-3.5">
        <h2 id="sources-title" className="text-[15px] leading-5 font-bold text-ink">
          Sources
        </h2>
        <div className="mt-2">{sources}</div>
      </section>
    </nav>
  );
}

/** Below 1024px: the kinds and Watching as one horizontal row above the cards. */
export function SiftRow({ sift, onSift }: { sift: Sifting; onSift: (next: Sifting) => void }) {
  const pill =
    "inline-flex h-9 flex-none items-center rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors duration-(--motion-fast)";
  const item = (active: boolean) =>
    cn(pill, active ? "bg-ink text-background" : "text-ink-2 hover:bg-surface hover:text-ink");
  return (
    <div
      role="group"
      aria-label="Sift incidents"
      className="flex flex-wrap gap-1"
    >
      {KINDS.map((k) => {
        const active = sift.kind === k.id && !sift.watching && !sift.company;
        return (
          <button
            key={k.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSift({ kind: k.id, watching: false, company: null })}
            className={item(active)}
          >
            {k.id === "all" ? "All" : k.label}
          </button>
        );
      })}
      <button
        type="button"
        aria-pressed={sift.watching}
        onClick={() => onSift({ kind: "all", watching: !sift.watching, company: null })}
        className={item(sift.watching)}
      >
        Watching
      </button>
    </div>
  );
}
