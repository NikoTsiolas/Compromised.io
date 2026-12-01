"use client";

// Sifting the incident log (#18; restructured 2026-12-01). The owner, 2026-11-28: "have a side bar
// on the left as well for options to sift through similar to that higgsfield screenshot"; the
// outside review he passed on, 2026-12-01: the sidebar holds only the filters and Watching. So:
// the view (Incidents, Vulnerabilities, Research), the type within it (known exploitation for
// Vulnerabilities), the date, one organisation, the sort (Latest, Trending), and Watching below a
// hairline, being the reader's own. The companies hit most and the sources moved to the overview.
//
// One control style for every choice on the page (Impeccable's critique counted eleven): words in
// ink-2, the chosen one in ink and underlined; no fill, no pill, no border. A group's name is a
// small label in ink-3. After Linear's sidebar (Mobbin: views and filters as quiet text rows, the
// state in weight and ink rather than a box).
import { ChevronDown, ListFilter } from "lucide-react";
import { useId, useState } from "react";

import { choice } from "@/components/log/controls";
import { DATES, TYPES, VIEWS, type Sifting } from "@/lib/sifting";
import { cn } from "@/lib/utils";

const label = "text-[13px] leading-[18px] font-bold text-ink-3";

export function SiftSidebar({
  sift,
  onSift,
  organisations,
}: {
  sift: Sifting;
  onSift: (next: Sifting) => void;
  /** Every organisation the current view names, for the organisation filter. */
  organisations: string[];
}) {
  return (
    <nav aria-label="Sift incidents" className="flex flex-col gap-6 max-lg:hidden">
      <Groups sift={sift} onSift={onSift} organisations={organisations} layout="column" />
    </nav>
  );
}

/** Below 1024px: the views and Watching in one row above the cards, the rest behind "Filters". */
export function SiftRow({
  sift,
  onSift,
  organisations,
}: {
  sift: Sifting;
  onSift: (next: Sifting) => void;
  organisations: string[];
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <nav aria-label="Sift incidents" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <ViewChoices sift={sift} onSift={onSift} />
        <WatchingChoice sift={sift} onSift={onSift} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className={cn(choice(open), "ml-auto inline-flex items-center gap-1.5")}
        >
          <ListFilter aria-hidden className="size-4" strokeWidth={2} />
          Filters
        </button>
      </div>
      {open && (
        <div id={id} className="flex flex-col gap-4 border-t border-rule pt-3">
          <Groups sift={sift} onSift={onSift} organisations={organisations} layout="row" />
        </div>
      )}
    </nav>
  );
}

function ViewChoices({ sift, onSift, column = false }: { sift: Sifting; onSift: (s: Sifting) => void; column?: boolean }) {
  return (
    <div role="group" aria-label="View" className={cn("flex gap-x-5", column ? "flex-col" : "flex-wrap")}>
      {VIEWS.map((v) => {
        const on = sift.view === v.id && !sift.watching;
        return (
          <button
            key={v.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSift({ ...sift, view: v.id, type: null, exploited: false, watching: false })}
            className={choice(on)}
          >
            {v.label}
          </button>
        );
      })}
    </div>
  );
}

function WatchingChoice({ sift, onSift }: { sift: Sifting; onSift: (s: Sifting) => void }) {
  return (
    <button
      type="button"
      aria-pressed={sift.watching}
      onClick={() => onSift({ ...sift, watching: !sift.watching })}
      className={choice(sift.watching)}
    >
      Watching
    </button>
  );
}

function Groups({
  sift,
  onSift,
  organisations,
  layout,
}: {
  sift: Sifting;
  onSift: (s: Sifting) => void;
  organisations: string[];
  layout: "column" | "row";
}) {
  const column = layout === "column";
  const row = cn("flex gap-x-5", column ? "flex-col" : "flex-wrap");
  const types =
    sift.view === "incidents"
      ? [{ on: !sift.type, text: "Any type", to: { type: null } }, ...TYPES.map((t) => ({ on: sift.type === t.id, text: t.label, to: { type: t.id } }))]
      : sift.view === "vulnerabilities"
        ? [
            { on: !sift.exploited, text: "Any vulnerability", to: { exploited: false } },
            { on: sift.exploited, text: "Known to be exploited", to: { exploited: true } },
          ]
        : [];
  const orgId = useId();
  return (
    <>
      {column && (
        <div className="flex flex-col gap-1">
          <ViewChoices sift={sift} onSift={onSift} column />
          {/* the reader's own view, apart from the site's */}
          <div className="mt-2 border-t border-rule pt-2">
            <WatchingChoice sift={sift} onSift={onSift} />
          </div>
        </div>
      )}
      {types.length > 0 && (
        <Group name="Type" className={row}>
          {types.map((t) => (
            <button
              key={t.text}
              type="button"
              aria-pressed={t.on}
              onClick={() => onSift({ ...sift, ...t.to })}
              className={choice(t.on)}
            >
              {t.text}
            </button>
          ))}
        </Group>
      )}
      <Group name="Date" className={row}>
        {DATES.map((d) => (
          <button
            key={d.label}
            type="button"
            aria-pressed={sift.days === d.days}
            onClick={() => onSift({ ...sift, days: d.days })}
            className={choice(sift.days === d.days)}
          >
            {d.label}
          </button>
        ))}
      </Group>
      <div className="flex flex-col gap-1">
        <label htmlFor={orgId} className={label}>
          Organisation
        </label>
        <span className="relative">
        <select
          id={orgId}
          value={sift.company ?? ""}
          onChange={(e) => onSift({ ...sift, company: e.target.value || null })}
          className={cn(choice(Boolean(sift.company)), "w-full cursor-pointer appearance-none truncate bg-transparent pr-6")}
        >
          <option value="">Any organisation</option>
          {sift.company && !organisations.includes(sift.company) && <option value={sift.company}>{sift.company}</option>}
          {organisations.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-0 size-4 -translate-y-1/2 text-ink-3" strokeWidth={2} />
        </span>
      </div>
      <Group name="Sort" className={row}>
        {(["latest", "trending"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={sift.sort === s}
            onClick={() => onSift({ ...sift, sort: s })}
            className={choice(sift.sort === s)}
          >
            {s === "latest" ? "Latest" : "Trending"}
          </button>
        ))}
      </Group>
    </>
  );
}

function Group({ name, className, children }: { name: string; className: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <span id={id} className={label}>
        {name}
      </span>
      <div role="group" aria-labelledby={id} className={className}>
        {children}
      </div>
    </div>
  );
}
