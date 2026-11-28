// One incident in the log (#18), in the card family the owner pointed to on 2026-11-28 (Mobbin:
// Higgsfield's community feed, "this screenshot is a really good concept ... with our own
// twist"): a header line, a big picture filling its width and a quiet action row. Our twist:
// no frame at all (the owner, later that day: "im not a fan of the border around each post
// look"; posts are set apart by space and the picture), and nothing about engagement. The header carries the organisation's logo or lettermark, the incident's name
// (the API's template, "1Password data breach", linking to its page) and when it last changed,
// with Watch where the reference has "Following". Then the picture or a tile of the same size,
// what happened, how it happened when known, the trust line, and the action row: how many
// outlets, Details (every report's headline, linking to its publisher, and the event page) and
// Share. Publishers' headlines never lead. Every string from the API is rendered as React text.
import Link from "next/link";

import { CompanyAvatar } from "@/components/feed/company-avatar";
import { EventMedia } from "@/components/feed/event-media";
import { LocalTime } from "@/components/feed/local-time";
import { PostActions, WatchButton } from "@/components/feed/post-actions";
import {
  AiLabel,
  categoryName,
  MediaMorph,
  outletCount,
  storyImage,
  summaryText,
  TechnicalFacts,
} from "@/components/feed/story-parts";
import { Trust } from "@/components/feed/trust";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { incidentName, lastChanged } from "@/lib/incident-log";

export function IncidentCard({ item, now }: { item: FeedItem; now?: Date }) {
  const headingId = `incident-${item.id}-name`;
  const name = incidentName(item);
  const summary = summaryText(item);
  const changed = lastChanged(item);
  const onlyClaims = item.trust?.status === "claimed" && item.trust.sources.length === 1;
  const page = hasEventPage(item.id) ? eventPath(item.id) : undefined;

  return (
    <article
      aria-labelledby={headingId}
      data-slot="incident-card"
      data-organization={item.organization ?? undefined}
      className="flex w-full min-w-0 flex-col gap-3"
    >
      <header className="flex items-start gap-3">
        <CompanyAvatar organization={item.organization} logo={item.logo} />
        <div className="min-w-0 flex-1">
          <h3
            id={headingId}
            className="text-[16px] leading-[21px] font-bold tracking-[-0.01em] text-pretty text-ink"
          >
            {page ? (
              <Link href={page} className="story-link decoration-1 underline-offset-[3px]">
                {name}
              </Link>
            ) : (
              name
            )}
          </h3>
          <p className="mt-0.5 text-[13px] leading-[18px] text-ink-3" data-slot="changed">
            <span className="whitespace-nowrap">
              {changed === item.publishedAt ? "First reported " : "Updated "}
            </span>
            <LocalTime iso={changed} style="short-relative" now={now} className="font-mono text-xs whitespace-nowrap" />
          </p>
          {/* Phones: Watch under the name, so the name keeps the card's width. */}
          {item.organization && (
            <WatchButton company={item.organization} variant="pill" className="mt-2 sm:hidden" />
          )}
        </div>
        {item.organization && (
          <WatchButton
            company={item.organization}
            variant="pill"
            className="hidden flex-none sm:inline-flex"
          />
        )}
      </header>

      <MediaMorph id={item.id}>
        <EventMedia
          image={storyImage(item)}
          logo={item.logo}
          organization={item.organization}
          fallbackLabel={categoryName(item) ?? "Security incident"}
          size="post"
          ratio={16 / 9}
          className="rounded-[12px]"
        />
      </MediaMorph>

      {summary && (
        <p
          className="line-clamp-4 max-w-[68ch] text-[15px] leading-[22px] text-ink-2"
          data-slot="what-happened"
        >
          {summary.ai && <AiLabel />}
          {summary.text}
        </p>
      )}

      {(Boolean(item.attackVector) || Boolean(item.threatActors?.length)) && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[13px] leading-[18px]">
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

      <Trust trust={item.trust} layout="post" />

      <PostActions
        outlets={outletCount(item)}
        outletWord={onlyClaims ? "source" : "outlet"}
        organization={item.organization}
        share={{ title: name, url: page ?? item.url }}
        eventHref={page}
        details={<TechnicalFacts item={item} />}
        watch={false}
      />
    </article>
  );
}
