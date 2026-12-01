// One event's own page (#11, redesigned for #19 on the owner's "what it looks like when you click
// into each post"): the same card as the posts at its head (the incident's name, the picture of
// the showing report, stepping through every report, Watch and Share), the incident's standing
// beneath it, then what a reader came for, as a record rather than an article: what happened in
// plain words, what to do if a source says so, every report in the order it was published with
// each publisher's headline linking out, how it happened, and the technical details last. Each
// part is a row with its name at the left (above it on phones). Every string from the API is
// rendered as React text, never as HTML.
import type { ReactNode } from "react";

import { SourceCard } from "@/components/bencho-pro/source-card/source-card";
import { LocalTime } from "@/components/feed/local-time";
import { AiLabel, summaryText, TechnicalFacts } from "@/components/feed/story-parts";
import type { FeedItem } from "@/lib/feed";

export function EventView({ item }: { item: FeedItem }) {
  // A release (#21) says what it holds first, then its summary.
  const summary = item.release ? { text: item.release.summary, ai: false } : summaryText(item);
  const how = Boolean(item.attackVector) || Boolean(item.threatActors?.length);

  return (
    <div className="mx-auto max-w-[880px]">
      <SourceCard item={item} details={null} page />

      <div className="mt-10 border-t border-rule">
        {summary && (
          <Part id="event-what" title="What happened">
            <p className="max-w-[64ch] text-[17px] leading-[27px] text-ink">
              {summary.ai && <AiLabel />}
              {summary.text}
            </p>
          </Part>
        )}

        {item.actionLine && (
          <Part id="event-do" title="What to do">
            <p className="max-w-[64ch] text-[17px] leading-[27px] font-bold text-ink">
              <span className="text-[13px] font-normal text-ink-3">Advice from source </span>
              {item.actionLine}
            </p>
          </Part>
        )}

        <Part id="event-timeline" title="Timeline">
          {/* Every source, in the order they published, at the time they published. */}
          <ol aria-labelledby="event-timeline" className="flex flex-col gap-4">
            {item.sources.map((source) => (
              <li key={source.url} className="flex flex-col gap-1 text-[15px] leading-[22px]">
                <span className="font-mono text-xs leading-4 text-ink-3">
                  <LocalTime iso={source.publishedAt} style="full" />
                  {" · "}
                  {source.claim ? "Attacker claim, via " : ""}
                  {source.publisher}
                </span>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink underline decoration-rule decoration-1 underline-offset-[3px] hover:decoration-ink"
                >
                  {source.headline}
                </a>
              </li>
            ))}
          </ol>
        </Part>

        {how && (
          <Part id="event-how" title="How it happened">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[15px] leading-[22px]">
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
          </Part>
        )}

        <Part id="event-technical" title="Technical details" region>
          <TechnicalFacts item={item} sources={false} className="" />
        </Part>
      </div>
    </div>
  );
}

/** One part of the record: its name at the left from 768px, above it on phones. */
function Part({
  id,
  title,
  region = false,
  children,
}: {
  id: string;
  title: string;
  /** A landmark of its own (the technical details are reached directly). */
  region?: boolean;
  children: ReactNode;
}) {
  const Tag = region ? "section" : "div";
  return (
    <Tag
      aria-labelledby={region ? id : undefined}
      className="grid gap-x-10 gap-y-3 border-b border-rule py-6 md:grid-cols-[180px_minmax(0,1fr)]"
    >
      <h2 id={id} className="text-[15px] leading-[22px] font-bold text-ink">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </Tag>
  );
}
