// The incident log, the first page (#18), shared by the real page and the sample preview so both
// show exactly the same components. Features first: a band of three instruments (the globe, the
// calendar and the exploited-flaws chart), each with one plain sentence saying what it shows.
// Then the incidents as a grid of cards, picture on top and the description beneath. The Feed
// (/feed) keeps the full list with its categories.
import Link from "next/link";

import { NewEventsBar } from "@/components/bencho-pro/new-events-bar";
import { MarkSeen } from "@/components/bencho-pro/text-fade/arrival-fade";
import { CalendarPanel } from "@/components/log/calendar-panel";
import { GlobePanel } from "@/components/log/globe-panel";
import { IncidentCard } from "@/components/log/incident-card";
import { ExploitationChart } from "@/components/widgets/exploitation-chart";
import type { MonthFigure } from "@/components/widgets/types";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { FeedItem } from "@/lib/feed";
import { FEED_PATH } from "@/lib/feed-url";
import type { Days, Places } from "@/lib/incident-log";

/** How many incidents the log shows as cards; the Feed has the rest. */
export const LOG_LENGTH = 24;

export function LogView({
  items,
  places,
  days,
  frequency,
  now,
  polling = true,
}: {
  items: FeedItem[];
  /** null: the figures could not be loaded; each instrument then says so. */
  places: Places | null;
  days: Days | null;
  frequency: MonthFigure[] | null;
  now?: Date;
  /** Off on the sample preview, which has nothing to poll. */
  polling?: boolean;
}) {
  const newest = items[0];
  const shown = items.slice(0, LOG_LENGTH);

  return (
    <>
      <h1 className="sr-only">Incident log</h1>
      {polling ? (
        <NewEventsBar
          key={newest?.id ?? "none"}
          newestId={newest?.id ?? null}
          newestPublishedAt={newest?.publishedAt ?? null}
          quietLine={false}
        />
      ) : (
        // The same slot where nothing polls (the sample preview), so both share one rhythm.
        <div aria-hidden className="h-11" />
      )}
      <MarkSeen ids={items.map((i) => i.id)} />

      <div
        data-slot="instruments"
        className="grid grid-cols-1 gap-y-8 border-b border-rule pt-2 pb-8 sm:pt-3 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3 lg:gap-x-0 lg:divide-x lg:divide-rule"
      >
        <div className="flex min-w-0 lg:pr-8">
          <GlobePanel places={places} />
        </div>
        <div className="flex min-w-0 border-t border-rule pt-8 md:border-t-0 md:pt-0 lg:px-8">
          <CalendarPanel days={days} />
        </div>
        <section
          aria-labelledby="chart-title"
          className="flex min-w-0 flex-col border-t border-rule pt-8 md:col-span-2 lg:col-span-1 lg:border-t-0 lg:pt-0 lg:pl-8"
        >
          <h2 id="chart-title" className="text-[15px] leading-5 font-bold text-ink">
            Flaws attackers are using
          </h2>
          <p className="mt-1 max-w-[42ch] text-[14px] leading-5 text-ink-2">
            Security flaws newly confirmed as used in attacks, each month, from the US
            government&apos;s list. Months in red were unusually busy.
          </p>
          <div className="mt-4">
            <ExploitationChart frequency={frequency} />
          </div>
        </section>
      </div>

      <section aria-labelledby="incidents-title" className="pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="incidents-title" className="text-[20px] leading-6 font-bold tracking-[-0.01em] text-ink">
            Latest incidents
          </h2>
          {items.length > 0 && (
            <Link
              href={FEED_PATH}
              className="text-[13px] leading-[18px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
            >
              Every incident, by category, in the Feed
            </Link>
          )}
        </div>
        {shown.length === 0 ? (
          <Empty className="mt-6 border border-rule">
            <EmptyHeader>
              <EmptyTitle>No incidents yet</EmptyTitle>
              <EmptyDescription>Incidents appear here as soon as sources report them.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul
            aria-label="Incidents"
            className="mt-5 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
          >
            {shown.map((item) => (
              <li key={item.id} className="flex min-w-0">
                <IncidentCard item={item} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
