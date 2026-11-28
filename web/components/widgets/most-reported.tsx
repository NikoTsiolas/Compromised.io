// Most reported organisations: who appears in the most events over the last 30 days, by count
// of events, never by clicks or engagement. Attacker claims nobody else reported never count
// (compromised.widgets.most_reported). Name, bar and count only: the letter tiles that sat
// before each name were removed with the other small square glyphs (#18).
import type { OrganisationFigure } from "./types";

export function MostReported({ items }: { items: OrganisationFigure[] | null }) {
  if (!items || items.length === 0) {
    return (
      <p className="text-[13px] leading-[18px] text-ink-3">
        No figures yet. Counts appear once events are tallied by organisation.
      </p>
    );
  }
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ol className="flex flex-col gap-2.5">
      {items.slice(0, 5).map((org) => (
        <li key={org.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5">
          <span className="min-w-0">
            <span className="block truncate text-[13px] leading-[18px] text-ink">{org.name}</span>
            <span aria-hidden className="mt-1.5 block h-[3px] overflow-hidden rounded-[1px] bg-background">
              {/* the count ramp's step for the count, as in the sidebar's list (#19) */}
              <span
                className="block h-full"
                style={{
                  width: `${(org.count / max) * 100}%`,
                  background: `var(--c-heat-${Math.min(4, Math.max(1, org.count))})`,
                }}
              />
            </span>
          </span>
          <span className="font-mono text-xs text-ink-2 tabular">
            {org.count}
            <span className="sr-only"> events</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
