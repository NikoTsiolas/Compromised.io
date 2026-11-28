// The incident log, the first page (#18), shared by the real page and the sample preview so both
// show exactly the same components. Three instruments (the globe, the calendar and the
// exploited-flaws chart), each with one plain sentence saying what it shows, and the incidents as
// large image-first cards. The shell follows the reference the owner sent on 2026-11-28
// (Higgsfield's community feed): one centre column of cards with pill filters above, and the
// instruments as widget cards in a right rail on desktop; on phones and tablets the instruments
// come first, as a band, as the owner first asked. The Feed (/feed) keeps the full list with its
// categories.
import { NewEventsBar } from "@/components/bencho-pro/new-events-bar";
import { MarkSeen } from "@/components/bencho-pro/text-fade/arrival-fade";
import { CalendarPanel } from "@/components/log/calendar-panel";
import { GlobePanel } from "@/components/log/globe-panel";
import { LogIncidents } from "@/components/log/log-incidents";
import { ExploitationChart } from "@/components/widgets/exploitation-chart";
import type { MonthFigure } from "@/components/widgets/types";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { FeedItem } from "@/lib/feed";
import type { Days, Places } from "@/lib/incident-log";

/** Each instrument as a rounded widget card, after the reference's rail (white, hairline). */
const widget = "flex min-w-0 rounded-[16px] border border-rule p-5";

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

      {/* The instruments come first in reading order; on a desktop they sit to the right, so
          keyboard readers can skip straight to the cards. */}
      <a
        href="#incidents-title"
        className="sr-only focus:not-sr-only focus:mb-2 focus:inline-block focus:rounded-full focus:border focus:border-ink focus:px-4 focus:py-2 focus:text-[14px] focus:font-medium focus:text-ink"
      >
        Skip to the incidents
      </a>
      <div className="mt-2 grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,680px)_340px] lg:justify-center">
        {/* The instruments come first in reading order. Phones and tablets show them first, as
            a band; from 1024px they are the right-hand rail beside the cards, so the first
            screen holds both the instruments and the incidents they count (#18). */}
        <div
          data-slot="instruments"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:self-start"
        >
          <div className={widget}>
            <GlobePanel places={places} />
          </div>
          <div className={widget}>
            <CalendarPanel days={days} />
          </div>
          <section aria-labelledby="chart-title" className={`${widget} flex-col md:col-span-2`}>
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

        <section
          aria-labelledby="incidents-title"
          className="min-w-0 lg:col-start-1 lg:row-start-1"
        >
          <h2 id="incidents-title" tabIndex={-1} className="scroll-mt-4 text-[20px] leading-6 font-bold tracking-[-0.01em] text-ink">
            Latest incidents
          </h2>
          {shown.length === 0 ? (
            <Empty className="mt-4 rounded-[16px] border border-rule">
              <EmptyHeader>
                <EmptyTitle>No incidents yet</EmptyTitle>
                <EmptyDescription>Incidents appear here as soon as sources report them.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <LogIncidents items={shown} now={now} />
          )}
        </section>
      </div>
    </>
  );
}
