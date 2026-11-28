// One incident in the log's grid (#18): the picture or a tile of the same size on top, then the
// incident's name, what happened, the trust line, how it happened when known, how many sources
// and when it last changed, and Watch. An incident is one record that several reports feed, so
// it is named for the incident (the API's template, "1Password data breach"); publishers'
// headlines appear only in its reports, each linking to the publisher. The name links to the
// incident's own page. Every string from the API is rendered as React text.
//
// Mobbin references: Etsy's and Fabric's grids (picture on top, a short title and one line of
// facts beneath, every card the same width).
import Link from "next/link";

import { EventMedia } from "@/components/feed/event-media";
import { LocalTime } from "@/components/feed/local-time";
import { WatchButton } from "@/components/feed/post-actions";
import {
  AiLabel,
  categoryName,
  MediaMorph,
  storyImage,
  summaryText,
} from "@/components/feed/story-parts";
import { Trust } from "@/components/feed/trust";
import { ReportsToggle } from "@/components/log/reports";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { incidentName, lastChanged } from "@/lib/incident-log";

export function IncidentCard({ item, now }: { item: FeedItem; now?: Date }) {
  const headingId = `incident-${item.id}-name`;
  const name = incidentName(item);
  const summary = summaryText(item);
  const outlets = new Set(item.sources.map((s) => s.publisher)).size || 1;
  const reports = Math.max(1, item.sources.length);
  const changed = lastChanged(item);

  return (
    <article aria-labelledby={headingId} data-slot="incident-card" className="flex min-w-0 flex-col">
      <MediaMorph id={item.id}>
        <EventMedia
          image={storyImage(item)}
          logo={item.logo}
          organization={item.organization}
          fallbackLabel={categoryName(item) ?? "Security incident"}
          size="card"
          ratio={16 / 10}
        />
      </MediaMorph>

      <h3
        id={headingId}
        className="mt-3 text-[17px] leading-[22px] font-bold tracking-[-0.01em] text-pretty text-ink"
      >
        {hasEventPage(item.id) ? (
          <Link
            href={eventPath(item.id)}
            className="story-link decoration-1 underline-offset-[3px]"
          >
            {name}
          </Link>
        ) : (
          name
        )}
      </h3>

      <p className="mt-1 text-[13px] leading-[18px] text-ink-3">
        <span className="font-mono text-xs tabular">{reports}</span>{" "}
        {reports === 1 ? "report" : "reports"} from{" "}
        <span className="font-mono text-xs tabular">{outlets}</span>{" "}
        {outlets === 1 ? "source" : "sources"}
        <span aria-hidden> · </span>
        {changed === item.publishedAt ? "first reported " : "updated "}
        <LocalTime iso={changed} style="short" now={now} className="font-mono text-xs" />
      </p>

      {summary && (
        <p className="mt-2 line-clamp-4 text-[14px] leading-5 text-ink-2" data-slot="what-happened">
          {summary.ai && <AiLabel />}
          {summary.text}
        </p>
      )}

      {(Boolean(item.attackVector) || Boolean(item.threatActors?.length)) && (
        <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[13px] leading-[18px]">
          {item.attackVector && (
            <>
              <dt className="text-ink-3">How</dt>
              <dd className="text-ink">{item.attackVector}</dd>
            </>
          )}
          {item.threatActors && item.threatActors.length > 0 && (
            // A source's attribution, as text. Never a place on the globe.
            <>
              <dt className="text-ink-3">Named by a source</dt>
              <dd className="text-ink">{item.threatActors.join(", ")}</dd>
            </>
          )}
        </dl>
      )}

      <Trust trust={item.trust} className="mt-3 border-t border-rule pt-2" />

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 pt-2">
        <ReportsToggle sources={item.sources} />
        {item.organization && <WatchButton company={item.organization} />}
      </div>
    </article>
  );
}
