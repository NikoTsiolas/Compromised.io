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
import { RecentlyExploited } from "@/components/widgets/recently-exploited";
import type { CompaniesByPeriod } from "@/components/bencho-pro/company-race/periods";
import type { ExploitedFlaw, MonthFigure } from "@/components/widgets/types";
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

/** How many incidents the log shows as cards at first, and how many more each "Show more" adds. */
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
  views,
  initial,
  now,
  polling = true,
}: {
  /** Each kind's own list from the API, shown in place when the sidebar chooses it. */
  views?: Record<string, FeedItem[]>;
  /** Where the page opens, from its address. */
  initial?: { kind: string; watching: boolean; company?: string | null };
  recentlyExploited: ExploitedFlaw[] | null;
  /** The companies named most, per period, for the sidebar. */
  mostReported: CompaniesByPeriod;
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
  // Incidents recorded over the last 30 days, from the calendar's own counts.
  const recent = days ? days.days.slice(-30).reduce((n, d) => n + d.count, 0) : null;

  return (
    <>
      <MarkSeen ids={items.map((i) => i.id)} />

      <LogBody
        lead={
          // The page's one statement (#19, the owner: "please change how 'The internets incident
          // log' looks"): no longer a line floating over all three columns, but the head of the
          // column it names, aligned with its posts, with one plain fact beneath it; the sidebar
          // and the instruments start level with it.
          <header className="pb-2">
            <h1 className="text-[30px] leading-[34px] font-bold tracking-[-0.03em] text-balance text-ink sm:text-[38px] sm:leading-[42px]">
              The internet&rsquo;s incident log
            </h1>
            {recent !== null && (
              <p className="mt-2 text-[15px] leading-[22px] text-ink-2" data-slot="statement">
                {recent === 0 ? (
                  "No incident in the last 30 days in which an organisation was itself hit."
                ) : (
                  <>
                    <span className="font-mono text-[14px] font-bold text-ink tabular">{recent}</span>{" "}
                    {recent === 1 ? "incident" : "incidents"} in the last 30 days in which an
                    organisation was itself hit, each reported by a news outlet or an official source.
                  </>
                )}
              </p>
            )}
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
          </header>
        }
        items={items}
        days={days}
        limit={LOG_LENGTH}
        views={views}
        initial={initial}
        now={now}
        rail={
          // The globe, the chart and the newest exploited flaws: the right column from 1024px,
          // two by two on tablets, one under another on phones (after the first incidents).
          <div data-slot="instruments" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:flex lg:flex-col">
            <div className={widget}>
              <GlobePanel places={places} />
            </div>
            <Widget id="chart" title="Flaws attackers are using" sentence="Security flaws newly confirmed as used in attacks, each month, from the US government’s list. Months in teal were unusually busy.">
              <ExploitationChart frequency={frequency} />
            </Widget>
            <Widget id="recent" title="Recently exploited" sentence="The newest flaws known to be used in attacks, in products people use.">
              <RecentlyExploited items={recentlyExploited} />
            </Widget>
          </div>
        }
        companies={mostReported}
        sources={sourceStatus}
      />
    </>
  );
}
