"use client";

// Sifting the incident log (#18; the owner, 2026-11-28: "have a side bar on the left as well for
// options to sift through similar to that higgsfield screenshot"). One way to do each thing: the
// kinds of incident and Watching are a quiet vertical list in the left sidebar from 1024px, and a
// horizontal row above the cards below that; choosing a company in "Hit most" narrows to that
// company. Research and Trending are not in the log's incidents (research is not an incident,
// Trending is a ranking), so they lead to the Feed, which has them. State reads from words,
// weight and one ink highlight, never from a marker glyph.
import Link from "next/link";
import type { ReactNode } from "react";

import type { OrganisationFigure } from "@/components/widgets/types";
import { feedHref } from "@/lib/feed-url";
import { cn } from "@/lib/utils";

/** The kinds a reader can narrow the log to, by the API's tab ids. */
export const KINDS: { id: string; label: string }[] = [
  { id: "all", label: "All incidents" },
  { id: "breaches", label: "Breaches" },
  { id: "ransomware", label: "Ransomware" },
  { id: "under-attack", label: "Under attack" },
  { id: "update-now", label: "Update now" },
];
const IN_FEED: { id: string; label: string }[] = [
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
}: {
  sift: Sifting;
  onSift: (next: Sifting) => void;
  companies: OrganisationFigure[] | null;
  /** The sources' status list (components/ingestion-status.tsx). */
  sources: ReactNode;
}) {
  const kindOn = (id: string) => sift.kind === id && !sift.watching && !sift.company;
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
        {IN_FEED.map((k) => (
          <li key={k.id}>
            <Link href={feedHref({ tab: k.id })} className={row}>
              {k.label}
              <span className="text-[13px] text-ink-3">in the Feed</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="companies-title" className="px-3.5">
        <h2 id="companies-title" className="text-[15px] leading-5 font-bold text-ink">
          Companies hit most
        </h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-ink-3">Last 30 days. Choose one to see its incidents.</p>
        {!companies || companies.length === 0 ? (
          <p className="mt-3 text-[13px] leading-[18px] text-ink-3">No counts yet.</p>
        ) : (
          <ul className="mt-2 -mx-3.5 flex flex-col gap-0.5">
            {companies.slice(0, 6).map((c) => {
              const chosen = sift.company?.toLowerCase() === c.name.toLowerCase();
              return (
                <li key={c.name}>
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() =>
                      onSift({ kind: "all", watching: false, company: chosen ? null : c.name })
                    }
                    className={cn(row, chosen && on)}
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="flex-none text-[13px] text-ink-3">
                      <span className="font-mono text-xs tabular">{c.count}</span>{" "}
                      {c.count === 1 ? "incident" : "incidents"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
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
      className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6"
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
