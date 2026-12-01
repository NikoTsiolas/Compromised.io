// The incident log, the first page (#18), shared by the real page and the sample preview so both
// show exactly the same components. Since 2026-12-01 (the owner: "do you think we have too much
// here?", the outside review he passed on, and Impeccable's critique): the page's title with one
// line of fact and, once, what the counts count; the calendar across the top of the centre, then
// the feed, which dominates; the filters on the left; on the right one quiet overview without
// frames, its blocks parted by hairlines (after Higgsfield's and Bluesky's rails on Mobbin): the
// globe, the exploited-flaws chart, the companies hit most and the sources as one line of state.
// "Recently exploited" left the page: the Vulnerabilities view with "Known to be exploited" is
// the same list, with the posts' evidence.
import { NewEventsBar } from "@/components/bencho-pro/new-events-bar";
import { MarkSeen } from "@/components/bencho-pro/text-fade/arrival-fade";
import { GlobePanel } from "@/components/log/globe-panel";
import { LogBody } from "@/components/log/log-incidents";
import type { ReactNode } from "react";

import { ExploitationChart } from "@/components/widgets/exploitation-chart";
import type { CompaniesByPeriod } from "@/components/bencho-pro/company-race/periods";
import { Companies } from "@/components/log/companies";
import type { MonthFigure } from "@/components/widgets/types";
import type { FeedItem } from "@/lib/feed";
import type { Days, Places } from "@/lib/incident-log";
import type { Sifting } from "@/lib/sifting";

/** One block of the overview: a title, at most one sentence, then the thing. No frame. */
function Block({
  id,
  title,
  sentence,
  className,
  children,
}: {
  id: string;
  title: string;
  sentence?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={`flex min-w-0 flex-col ${className ?? ""}`}>
      <h2 id={`${id}-title`} className="text-[15px] leading-5 font-bold text-ink">
        {title}
      </h2>
      {sentence && <p className="mt-1 text-[14px] leading-5 text-ink-2">{sentence}</p>}
      <div className="mt-3">{children}</div>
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
  initial?: Sifting;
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
              <p className="mt-2 text-[16px] leading-6 text-ink" data-slot="statement">
                {recent === 0 ? (
                  "No incident in the last 30 days."
                ) : (
                  <>
                    <span className="font-mono font-bold tabular">{recent}</span>{" "}
                    {recent === 1 ? "incident" : "incidents"} in the last 30 days.
                  </>
                )}
              </p>
            )}
            {/* What every count on the page counts (#21), said once, as the API says it. */}
            <p className="mt-1 max-w-[72ch] text-[13px] leading-[18px] text-pretty text-ink-3" data-slot="rule">
              {days?.rule ??
                "Counts incidents in which an organisation was itself hit, each reported by a news outlet or an official source."}
            </p>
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
        rail={<Overview places={places} frequency={frequency} companies={mostReported} sources={sourceStatus} />}
      />
    </>
  );
}

/** The right column from 1024px (after the feed below that): one quiet overview. */
function Overview({
  places,
  frequency,
  companies,
  sources,
}: {
  places: Places | null;
  frequency: MonthFigure[] | null;
  companies: CompaniesByPeriod;
  sources: ReactNode;
}) {
  return (
    <div data-slot="instruments" className="flex flex-col divide-y divide-rule [&>*]:py-6 [&>*:first-child]:pt-0">
      <GlobePanel places={places} />
      <Block
        id="chart"
        // above the block after it, so the chart's tooltip is never covered
        className="relative z-10"
        title="Flaws attackers are using"
        sentence="Flaws added to the US government's list of exploited vulnerabilities (CISA KEV), by month."
      >
        <ExploitationChart frequency={frequency} />
      </Block>
      <Companies companies={companies} />
      <Block id="sources" title="Sources">
        {sources}
      </Block>
    </div>
  );
}
