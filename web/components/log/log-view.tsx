// The incident log, the first page (#18), shared by the real page and the sample preview so both
// show exactly the same components. After the owner's review of 2026-11-28: the tagline as the
// page's title; the calendar of incidents per day across the top, choosing a day filtering the
// cards; the incidents as large image-first cards in one column (his Higgsfield reference); the
// globe and the exploited-flaws chart as rounded widget cards in a right rail from 1024px, and
// after the first three cards on smaller screens. The Feed (/feed) keeps the full list with its
// categories.
import { NewEventsBar } from "@/components/bencho-pro/new-events-bar";
import { MarkSeen } from "@/components/bencho-pro/text-fade/arrival-fade";
import { GlobePanel } from "@/components/log/globe-panel";
import { LogBody } from "@/components/log/log-incidents";
import type { ReactNode } from "react";

import { ExploitationChart } from "@/components/widgets/exploitation-chart";
import { MostReported } from "@/components/widgets/most-reported";
import { RecentlyExploited } from "@/components/widgets/recently-exploited";
import type { ExploitedFlaw, MonthFigure, OrganisationFigure } from "@/components/widgets/types";
import type { FeedItem } from "@/lib/feed";
import type { Days, Places } from "@/lib/incident-log";

/** Each instrument as a rounded widget card, after the reference's rail (white, hairline). */
const widget = "flex min-w-0 rounded-[16px] border border-rule p-5";

function Widget({
  id,
  title,
  sentence,
  children,
}: {
  id: string;
  title: string;
  sentence: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={`${widget} flex-col`}>
      <h2 id={`${id}-title`} className="text-[15px] leading-5 font-bold text-ink">
        {title}
      </h2>
      <p className="mt-1 text-[14px] leading-5 text-ink-2">{sentence}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** How many incidents the log shows as cards when no day is chosen; the Feed has the rest. */
export const LOG_LENGTH = 24;
/** How many incidents the page holds, so a chosen day can show its incidents as cards. */
export const LOG_HOLD = 100;

export function LogView({
  items,
  places,
  days,
  frequency,
  recentlyExploited,
  mostReported,
  sourceStatus,
  now,
  polling = true,
}: {
  recentlyExploited: ExploitedFlaw[] | null;
  mostReported: OrganisationFigure[] | null;
  /** The sources' status list (components/ingestion-status.tsx), streamed on the real page. */
  sourceStatus: ReactNode;
  /** Every incident the page holds, newest first (a chosen day may reach further back). */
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

  return (
    <>
      {/* The tagline, said once and plainly, as the page's title (it left the masthead). */}
      <h1 className="pt-6 text-[26px] leading-[30px] font-bold tracking-[-0.02em] text-ink sm:pt-8 sm:text-[30px] sm:leading-[34px]">
        The internet&rsquo;s incident log
      </h1>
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

      <LogBody
        items={items}
        days={days}
        limit={LOG_LENGTH}
        now={now}
        rail={
          // The globe, the chart and the newest exploited flaws: the right column from 1024px,
          // two by two on tablets, one under another on phones (after the first incidents).
          <div data-slot="instruments" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:flex lg:flex-col">
            <div className={widget}>
              <GlobePanel places={places} />
            </div>
            <Widget id="chart" title="Flaws attackers are using" sentence="Security flaws newly confirmed as used in attacks, each month, from the US government’s list. Months in red were unusually busy.">
              <ExploitationChart frequency={frequency} />
            </Widget>
            <Widget id="recent" title="Recently exploited" sentence="The newest flaws known to be used in attacks, in products people use.">
              <RecentlyExploited items={recentlyExploited} />
            </Widget>
          </div>
        }
        left={
          // The organisations named most and how the sources are doing: the left column.
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:flex lg:flex-col">
            <Widget id="most" title="Most reported organisations" sentence="Named in the most incidents in the last 30 days.">
              <MostReported items={mostReported} />
            </Widget>
            <Widget id="sources" title="Source status" sentence="When each source was last checked.">
              {sourceStatus}
            </Widget>
          </div>
        }
      />
    </>
  );
}
